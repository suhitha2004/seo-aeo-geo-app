import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { prisma } from '@/lib/prisma';
import { generateObjectWithFallback, getConfiguredProviders } from '@/lib/ai-provider';
import { z } from 'zod';

const BROWSER_HEADERS = {
    'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
};

const auditAiSchema = z.object({
    answerClarityScore: z.number().min(0).max(15).describe('Score 0-15 for AEO answer clarity: directness, snippet-readiness, and absence of fluff.'),
    answerClarityReasoning: z.string().describe('1-2 sentence evidence explaining the answer clarity score.'),
    factualCitabilityScore: z.number().min(0).max(15).describe('Score 0-15 for GEO citability: density of verifiable facts, stats, numbers, and citation hooks.'),
    factualCitabilityReasoning: z.string().describe('1-2 sentence evidence explaining the factual citability score.'),
});

export async function POST(request) {
    try {
        const { url, brandName, skipSave, aiProvider } = await request.json();

        if (!url) {
            return NextResponse.json({ error: 'URL is required' }, { status: 400 });
        }

        const parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
        const targetUrl = parsedUrl.href;
        // Requirement 1: Always resolve domain-root files using new URL(targetUrl).origin
        const origin = parsedUrl.origin;
        const domain = parsedUrl.hostname.replace(/^www\./, '');
        const targetBrand = (brandName || domain.split('.')[0]).trim();

        // Fetch main HTML, llms.txt, robots.txt, and sitemap.xml in parallel
        const [pageRes, llmsRes, robotsRes, sitemapRes] = await Promise.allSettled([
            fetch(targetUrl, { headers: BROWSER_HEADERS }),
            fetch(`${origin}/llms.txt`, { headers: BROWSER_HEADERS }),
            fetch(`${origin}/robots.txt`, { headers: BROWSER_HEADERS }),
            fetch(`${origin}/sitemap.xml`, { headers: BROWSER_HEADERS }),
        ]);

        if (pageRes.status !== 'fulfilled' || !pageRes.value.ok) {
            return NextResponse.json(
                { error: `Failed to fetch target URL: ${targetUrl} (Status: ${pageRes.status === 'fulfilled' ? pageRes.value.status : 'Network Error'})` },
                { status: 422 }
            );
        }

        const html = await pageRes.value.text();
        const $ = cheerio.load(html);
        const scoreBreakdown = [];
        const issues = [];

        // -------------------------------------------------------------
        // Fetch & parse robots.txt and sitemap.xml signals
        // -------------------------------------------------------------
        const robotsText = robotsRes.status === 'fulfilled' && robotsRes.value.ok ? await robotsRes.value.text() : '';
        const hasRobots = Boolean(robotsRes.status === 'fulfilled' && robotsRes.value.ok);

        let hasSitemap = false;
        let sitemapUrlCount = 0;
        let discoveredUrls = [];

        if (sitemapRes.status === 'fulfilled' && sitemapRes.value.ok) {
            const sitemapText = await sitemapRes.value.text();
            if (sitemapText.includes('<urlset') || sitemapText.includes('<sitemapindex')) {
                hasSitemap = true;
                const locMatches = [...sitemapText.matchAll(/<loc>(.*?)<\/loc>/gi)].map((m) => m[1].trim());
                sitemapUrlCount = locMatches.length;
                discoveredUrls = locMatches
                    .filter((u) => u.startsWith('http') && !u.endsWith('.xml'))
                    .slice(0, 8);
            }
        } else if (/^Sitemap:\s*https?:\/\//im.test(robotsText)) {
            hasSitemap = true;
        }

        // Fallback: extract top internal links from HTML navigation if sitemap has no page URLs
        if (discoveredUrls.length === 0) {
            const internalSet = new Set();
            $('a[href]').each((_, el) => {
                const href = $(el).attr('href');
                if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return;
                try {
                    const resolved = new URL(href, origin);
                    if (resolved.origin === origin && resolved.pathname !== '/' && resolved.pathname !== parsedUrl.pathname) {
                        internalSet.add(resolved.origin + resolved.pathname);
                    }
                } catch { }
            });
            discoveredUrls = Array.from(internalSet).slice(0, 8);
        }

        // -------------------------------------------------------------
        // Extract Core Page Content & DOM Structures
        // -------------------------------------------------------------
        const title = $('title').first().text().trim();
        const metaDesc = $('meta[name="description"]').attr('content')?.trim() || '';
        const canonicalHref = $('link[rel="canonical"]').attr('href')?.trim() || '';
        const hasViewport = $('meta[name="viewport"]').length > 0;

        const h1s = $('h1').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const h2s = $('h2').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const h3s = $('h3').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const allHeadings = [...h2s, ...h3s];

        const totalImages = $('img').length;
        const missingAltImages = $('img').filter((_, el) => !$(el).attr('alt') || $(el).attr('alt').trim() === '').length;
        const withAltImages = totalImages - missingAltImages;

        // Structured Schemas
        const schemaTypes = [];
        const rawSchemas = [];
        $('script[type="application/ld+json"]').each((_, el) => {
            try {
                const json = JSON.parse($(el).html() || '{}');
                rawSchemas.push(json);
                const items = Array.isArray(json) ? json : json['@graph'] || [json];
                items.forEach((item) => {
                    if (item['@type']) schemaTypes.push(String(item['@type']));
                });
            } catch { }
        });

        // Question Headings
        const questionHeadings = allHeadings.filter((h) =>
            /^(who|what|where|when|why|how|can|does|is|are|which|should)\b/i.test(h) || h.endsWith('?')
        );

        // Direct answer paragraphs (concise 35-70 word paragraphs following headings or in sections)
        const directAnswerParagraphs = [];
        $('p').each((_, el) => {
            const pText = $(el).text().replace(/\s+/g, ' ').trim();
            const words = pText.split(' ').filter(Boolean).length;
            if (words >= 35 && words <= 70) {
                // Check if preceded by a heading or within 2 siblings
                const prev = $(el).prev('h1, h2, h3, h4');
                if (prev.length > 0 || $(el).parent().find('h2, h3').length > 0) {
                    directAnswerParagraphs.push({ words, text: pText });
                }
            }
        });

        // Lists and tables
        const listCount = $('ul, ol, dl').length;
        const tableCount = $('table').length;

        // Clean SSR Body Text
        const $clean = cheerio.load(html);
        $clean('script, style, noscript, svg, nav, footer, header').remove();
        const bodyText = $clean('body').text().replace(/\s+/g, ' ').trim();
        const wordCount = bodyText ? bodyText.split(' ').filter(Boolean).length : 0;

        // -------------------------------------------------------------
        // Requirement 2A: Traditional SEO (100 pts deterministic)
        // -------------------------------------------------------------
        let seoScore = 0;

        // 1. HTTPS & 200 HTTP Status (15 pts)
        const isHttps = parsedUrl.protocol === 'https:';
        const is200 = pageRes.status === 'fulfilled' && pageRes.value.status >= 200 && pageRes.value.status < 300;
        let httpsPts = 0;
        let httpsStatus = 'fail';
        if (isHttps && is200) {
            httpsPts = 15;
            httpsStatus = 'pass';
        } else if (is200) {
            httpsPts = 8;
            httpsStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'high', message: 'Website uses unencrypted HTTP instead of HTTPS.' });
        } else {
            issues.push({ pillar: 'SEO', severity: 'critical', message: `Target returned non-200 HTTP status (${pageRes.value?.status || 'Error'}).` });
        }
        seoScore += httpsPts;
        scoreBreakdown.push({
            id: 'seo_https_status',
            category: 'SEO',
            name: 'HTTPS & 200 Status Code',
            earnedPoints: httpsPts,
            maxPoints: 15,
            status: httpsStatus,
            evidence: isHttps ? `Secure HTTPS connection with HTTP 200 OK (${targetUrl}).` : `Insecure HTTP protocol or non-200 status code.`,
        });

        // 2. Title Tag Length 30-60 chars (15 pts)
        const titleLen = title.length;
        let titlePts = 0;
        let titleStatus = 'fail';
        if (titleLen >= 30 && titleLen <= 60) {
            titlePts = 15;
            titleStatus = 'pass';
        } else if ((titleLen >= 15 && titleLen < 30) || (titleLen > 60 && titleLen <= 75)) {
            titlePts = 8;
            titleStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Title length is ${titleLen} characters (aim for 30–60 characters to optimize SERP display).` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: titleLen === 0 ? 'Missing <title> tag in HTML head.' : `Title length is ${titleLen} characters (suboptimal length).` });
        }
        seoScore += titlePts;
        scoreBreakdown.push({
            id: 'seo_title_length',
            category: 'SEO',
            name: 'Title Tag Optimization (30–60 chars)',
            earnedPoints: titlePts,
            maxPoints: 15,
            status: titleStatus,
            evidence: title ? `"${title.slice(0, 50)}${title.length > 50 ? '...' : ''}" (${titleLen} chars)` : 'No <title> tag found.',
        });

        // 3. Meta Description 110-160 chars (15 pts)
        const descLen = metaDesc.length;
        let descPts = 0;
        let descStatus = 'fail';
        if (descLen >= 110 && descLen <= 160) {
            descPts = 15;
            descStatus = 'pass';
        } else if ((descLen >= 50 && descLen < 110) || (descLen > 160 && descLen <= 230)) {
            descPts = 8;
            descStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Meta description length is ${descLen} characters (ideal: 110–160 characters).` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: descLen === 0 ? 'Missing meta description tag in HTML head.' : `Meta description length is ${descLen} characters (outside recommended range).` });
        }
        seoScore += descPts;
        scoreBreakdown.push({
            id: 'seo_meta_description',
            category: 'SEO',
            name: 'Meta Description (110–160 chars)',
            earnedPoints: descPts,
            maxPoints: 15,
            status: descStatus,
            evidence: metaDesc ? `"${metaDesc.slice(0, 50)}${metaDesc.length > 50 ? '...' : ''}" (${descLen} chars)` : 'No meta description tag found.',
        });

        // 4. Single H1 + Supporting H2s (15 pts)
        let h1Pts = 0;
        let h1Status = 'fail';
        if (h1s.length === 1 && h2s.length >= 1) {
            h1Pts = 15;
            h1Status = 'pass';
        } else if (h1s.length === 1) {
            h1Pts = 10;
            h1Status = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: 'Page has a single <h1> but lacks supporting <h2> headings.' });
        } else if (h1s.length > 1) {
            h1Pts = 7;
            h1Status = 'partial';
            issues.push({ pillar: 'SEO', severity: 'high', message: `Found ${h1s.length} multiple <h1> headings (should have exactly 1 per page).` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: 'Missing primary <h1> heading on page.' });
        }
        seoScore += h1Pts;
        scoreBreakdown.push({
            id: 'seo_heading_hierarchy',
            category: 'SEO',
            name: 'Single H1 + Supporting H2s',
            earnedPoints: h1Pts,
            maxPoints: 15,
            status: h1Status,
            evidence: `Found ${h1s.length} H1 tag(s) and ${h2s.length} H2 tag(s).`,
        });

        // 5. Canonical Tag (10 pts)
        let canonicalPts = 0;
        let canonicalStatus = 'fail';
        if (canonicalHref) {
            canonicalPts = 10;
            canonicalStatus = 'pass';
        } else {
            issues.push({ pillar: 'SEO', severity: 'medium', message: 'Missing canonical link tag (<link rel="canonical">).' });
        }
        seoScore += canonicalPts;
        scoreBreakdown.push({
            id: 'seo_canonical_tag',
            category: 'SEO',
            name: 'Canonical Tag',
            earnedPoints: canonicalPts,
            maxPoints: 10,
            status: canonicalStatus,
            evidence: canonicalHref ? `<link rel="canonical" href="${canonicalHref}">` : 'No canonical link tag specified.',
        });

        // 6. Image Alt-Text Ratio (10 pts)
        let altPts = 0;
        let altStatus = 'fail';
        if (totalImages === 0 || missingAltImages === 0) {
            altPts = 10;
            altStatus = 'pass';
        } else if (withAltImages / totalImages >= 0.7) {
            altPts = 6;
            altStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'low', message: `${missingAltImages} of ${totalImages} image(s) are missing alt attributes.` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'medium', message: `${missingAltImages} of ${totalImages} image(s) are missing alt attributes (${Math.round((withAltImages / totalImages) * 100)}% coverage).` });
        }
        seoScore += altPts;
        scoreBreakdown.push({
            id: 'seo_image_alt',
            category: 'SEO',
            name: 'Image Alt-Text Ratio',
            earnedPoints: altPts,
            maxPoints: 10,
            status: altStatus,
            evidence: totalImages === 0 ? 'No images on page.' : `${withAltImages}/${totalImages} image(s) have alt attributes (${Math.round((withAltImages / totalImages) * 100)}%).`,
        });

        // 7. Root sitemap.xml + robots.txt (10 pts)
        let mapRobotsPts = 0;
        let mapRobotsStatus = 'fail';
        if (hasRobots && hasSitemap) {
            mapRobotsPts = 10;
            mapRobotsStatus = 'pass';
        } else if (hasRobots || hasSitemap) {
            mapRobotsPts = 5;
            mapRobotsStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Found ${hasRobots ? 'robots.txt' : 'sitemap.xml'}, but missing ${!hasRobots ? 'robots.txt' : 'sitemap.xml'} at ${origin}.` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: `Neither /robots.txt nor /sitemap.xml found at ${origin}.` });
        }
        seoScore += mapRobotsPts;
        scoreBreakdown.push({
            id: 'seo_root_files',
            category: 'SEO',
            name: 'Root sitemap.xml + robots.txt',
            earnedPoints: mapRobotsPts,
            maxPoints: 10,
            status: mapRobotsStatus,
            evidence: `robots.txt: ${hasRobots ? 'Found (200)' : 'Missing'} | sitemap.xml: ${hasSitemap ? 'Found' : 'Missing'} at ${origin}.`,
        });

        // 8. Viewport Meta + Internal Links (10 pts)
        let viewportPts = 0;
        let viewportStatus = 'fail';
        if (hasViewport && discoveredUrls.length >= 3) {
            viewportPts = 10;
            viewportStatus = 'pass';
        } else if (hasViewport) {
            viewportPts = 6;
            viewportStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'low', message: `Mobile viewport is configured, but few internal links (${discoveredUrls.length}) were found.` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: 'Missing <meta name="viewport"> tag for mobile responsiveness.' });
        }
        seoScore += viewportPts;
        scoreBreakdown.push({
            id: 'seo_viewport_links',
            category: 'SEO',
            name: 'Viewport Meta + Internal Links',
            earnedPoints: viewportPts,
            maxPoints: 10,
            status: viewportStatus,
            evidence: hasViewport ? `Mobile viewport meta tag configured with ${discoveredUrls.length} internal links discovered.` : 'No viewport meta tag found.',
        });

        // -------------------------------------------------------------
        // AI Evaluation for AEO Clarity (15 pts) & GEO Citability (15 pts)
        // -------------------------------------------------------------
        let aiEvaluation = null;
        try {
            const availableProviders = getConfiguredProviders();
            if (availableProviders.length > 0) {
                const { object } = await generateObjectWithFallback({
                    schema: auditAiSchema,
                    prompt: `You are an expert search engine and LLM citation auditor. Evaluate this webpage for AEO (Answer Engine Optimization) and GEO (Generative Engine Optimization):
URL: ${targetUrl}
Title: ${title}
H1 Headings: ${h1s.join(' | ')}
Question Headings: ${questionHeadings.join(' | ')}
Content Sample: ${bodyText.slice(0, 2200)}

Score strictly:
1. answerClarityScore (0-15): Directness of answers, absence of fluff, snippet-readiness for voice assistants & Featured Snippets.
2. factualCitabilityScore (0-15): Density of verifiable facts, stats (%, numbers, dates), specific metrics, and cite-worthy claims for LLMs.`,
                }, aiProvider || 'auto');
                aiEvaluation = object;
            }
        } catch (aiErr) {
            console.warn('AI audit scoring fallback to heuristic:', aiErr?.message);
        }

        // Graceful deterministic heuristic if AI call is unavailable
        if (!aiEvaluation) {
            const statMatchesCount = (bodyText.match(/\b\d+(\.\d+)?%|\$\d+|\b\d{4}\b/g) || []).length;
            const hasGoodAnswers = directAnswerParagraphs.length > 0;
            aiEvaluation = {
                answerClarityScore: hasGoodAnswers ? 13 : (questionHeadings.length > 0 ? 9 : 6),
                answerClarityReasoning: hasGoodAnswers
                    ? `Found direct answer paragraphs structured for featured snippets and voice search.`
                    : (questionHeadings.length > 0
                        ? `Question headings exist, but answers could be more concise (aim for 40-60 words).`
                        : `Content lacks question-and-answer format for direct AI citations.`),
                factualCitabilityScore: statMatchesCount >= 4 ? 14 : (statMatchesCount >= 2 ? 10 : 5),
                factualCitabilityReasoning: statMatchesCount >= 2
                    ? `Found ${statMatchesCount} concrete statistics and numerical figures providing citation anchors for LLMs.`
                    : `Low numerical data points; adding verifiable statistics and metrics improves LLM citations.`,
            };
        }

        // -------------------------------------------------------------
        // Requirement 2B: AEO Readiness (85 pts deterministic + 15 pts AI)
        // -------------------------------------------------------------
        let aeoScore = 0;

        // 1. Valid JSON-LD Base Schema (15 pts)
        let schemaBasePts = 0;
        let schemaBaseStatus = 'fail';
        if (schemaTypes.length > 0) {
            schemaBasePts = 15;
            schemaBaseStatus = 'pass';
        } else {
            issues.push({ pillar: 'AEO', severity: 'high', message: 'No JSON-LD structured schema detected (required for Answer Engines).' });
        }
        aeoScore += schemaBasePts;
        scoreBreakdown.push({
            id: 'aeo_schema_base',
            category: 'AEO',
            name: 'Valid JSON-LD Base Schema',
            earnedPoints: schemaBasePts,
            maxPoints: 15,
            status: schemaBaseStatus,
            evidence: schemaTypes.length > 0 ? `Detected ${schemaTypes.length} schema type(s): ${schemaTypes.slice(0, 4).join(', ')}.` : 'No JSON-LD schema found.',
        });

        // 2. Rich AEO Schema Types (15 pts)
        const richTypes = schemaTypes.filter((t) =>
            /FAQPage|QAPage|HowTo|Course|Article|BlogPosting|EducationalOrganization|Product|LocalBusiness|Service|Organization/i.test(t)
        );
        let richSchemaPts = 0;
        let richSchemaStatus = 'fail';
        if (richTypes.length > 0) {
            richSchemaPts = 15;
            richSchemaStatus = 'pass';
        } else if (schemaTypes.length > 0) {
            richSchemaPts = 7;
            richSchemaStatus = 'partial';
            issues.push({ pillar: 'AEO', severity: 'medium', message: `Only basic schemas detected (${schemaTypes.join(', ')}). Add rich types like FAQPage, HowTo, or Article.` });
        } else {
            issues.push({ pillar: 'AEO', severity: 'high', message: 'Missing rich AEO schemas (FAQPage, Course, Article, EducationalOrganization).' });
        }
        aeoScore += richSchemaPts;
        scoreBreakdown.push({
            id: 'aeo_schema_rich',
            category: 'AEO',
            name: 'Rich AEO Schema Types',
            earnedPoints: richSchemaPts,
            maxPoints: 15,
            status: richSchemaStatus,
            evidence: richTypes.length > 0 ? `Rich schemas detected: ${richTypes.join(', ')}.` : (schemaTypes.length > 0 ? `Only basic schemas detected: ${schemaTypes.join(', ')}.` : 'No rich schema types found.'),
        });

        // 3. Question-Formatted H2/H3 Headings (20 pts)
        let qHeadingPts = 0;
        let qHeadingStatus = 'fail';
        if (questionHeadings.length >= 3) {
            qHeadingPts = 20;
            qHeadingStatus = 'pass';
        } else if (questionHeadings.length >= 1) {
            qHeadingPts = 12;
            qHeadingStatus = 'partial';
            issues.push({ pillar: 'AEO', severity: 'medium', message: `Only ${questionHeadings.length} question heading(s) found. Add 3+ to capture People Also Ask and voice search.` });
        } else {
            issues.push({ pillar: 'AEO', severity: 'high', message: 'No question-formatted H2/H3 headings found (e.g. "What is...", "How to...").' });
        }
        aeoScore += qHeadingPts;
        scoreBreakdown.push({
            id: 'aeo_question_headings',
            category: 'AEO',
            name: 'Question-Formatted H2/H3 Headings',
            earnedPoints: qHeadingPts,
            maxPoints: 20,
            status: qHeadingStatus,
            evidence: questionHeadings.length > 0 ? `${questionHeadings.length} question heading(s) found (e.g. "${questionHeadings[0].slice(0, 45)}").` : 'Zero question-formatted headings detected.',
        });

        // 4. Concise 40-60 Word Direct-Answer Paragraphs (20 pts)
        let directAnswerPts = 0;
        let directAnswerStatus = 'fail';
        if (directAnswerParagraphs.length >= 2) {
            directAnswerPts = 20;
            directAnswerStatus = 'pass';
        } else if (directAnswerParagraphs.length === 1) {
            directAnswerPts = 12;
            directAnswerStatus = 'partial';
            issues.push({ pillar: 'AEO', severity: 'medium', message: 'Found 1 direct-answer paragraph. Aim for 2+ concise (40–60 word) answers directly below headings.' });
        } else {
            issues.push({ pillar: 'AEO', severity: 'high', message: 'No concise 40–60 word direct-answer paragraphs found under headings.' });
        }
        aeoScore += directAnswerPts;
        scoreBreakdown.push({
            id: 'aeo_direct_answers',
            category: 'AEO',
            name: 'Concise 40–60 Word Direct Answers',
            earnedPoints: directAnswerPts,
            maxPoints: 20,
            status: directAnswerStatus,
            evidence: directAnswerParagraphs.length > 0 ? `${directAnswerParagraphs.length} concise direct-answer paragraph(s) (avg ~${Math.round(directAnswerParagraphs.reduce((s, p) => s + p.words, 0) / directAnswerParagraphs.length)} words) detected.` : 'No 40–60 word direct-answer paragraphs found.',
        });

        // 5. Scannable Lists & Tables (15 pts)
        let listTablePts = 0;
        let listTableStatus = 'fail';
        if (listCount >= 2 || tableCount >= 1) {
            listTablePts = 15;
            listTableStatus = 'pass';
        } else if (listCount === 1) {
            listTablePts = 8;
            listTableStatus = 'partial';
            issues.push({ pillar: 'AEO', severity: 'low', message: 'Found only 1 list. Adding structured tables or comparison bullets improves snippet extraction.' });
        } else {
            issues.push({ pillar: 'AEO', severity: 'medium', message: 'No bulleted lists (<ul>/<ol>) or structured tables found.' });
        }
        aeoScore += listTablePts;
        scoreBreakdown.push({
            id: 'aeo_lists_tables',
            category: 'AEO',
            name: 'Scannable Lists & Structured Tables',
            earnedPoints: listTablePts,
            maxPoints: 15,
            status: listTableStatus,
            evidence: `Found ${listCount} list(s) (<ul>/<ol>) and ${tableCount} table(s).`,
        });

        // 6. AI-Scored Answer Clarity (15 pts AI)
        const clarityScore = Math.min(15, Math.max(0, Math.round(aiEvaluation.answerClarityScore)));
        const clarityStatus = clarityScore >= 12 ? 'pass' : clarityScore >= 7 ? 'partial' : 'fail';
        if (clarityStatus === 'fail') {
            issues.push({ pillar: 'AEO', severity: 'medium', message: `AI evaluated answer clarity as low: ${aiEvaluation.answerClarityReasoning}` });
        }
        aeoScore += clarityScore;
        scoreBreakdown.push({
            id: 'aeo_ai_clarity',
            category: 'AEO',
            name: 'AI-Scored Answer Clarity & Snippet Readiness',
            earnedPoints: clarityScore,
            maxPoints: 15,
            status: clarityStatus,
            evidence: `${clarityScore}/15 pts - ${aiEvaluation.answerClarityReasoning}`,
        });

        // -------------------------------------------------------------
        // Requirement 2C: GEO Authority (85 pts deterministic + 15 pts AI)
        // -------------------------------------------------------------
        let geoScore = 0;

        // 1. Domain root /llms.txt returning 200 text/markdown (25 pts)
        const llmsOk = Boolean(llmsRes.status === 'fulfilled' && llmsRes.value.ok);
        const llmsContentType = llmsRes.status === 'fulfilled' ? (llmsRes.value.headers?.get('content-type') || '') : '';
        const isLlmsTextType = llmsContentType.includes('text/plain') || llmsContentType.includes('text/markdown') || llmsContentType.includes('text/x-markdown');
        let hasLlmsTxt = false;
        let llmsPts = 0;
        let llmsStatus = 'fail';

        if (llmsOk && isLlmsTextType) {
            hasLlmsTxt = true;
            llmsPts = 25;
            llmsStatus = 'pass';
        } else if (llmsOk) {
            hasLlmsTxt = true;
            llmsPts = 10;
            llmsStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'medium', message: `${origin}/llms.txt returned HTTP 200, but Content-Type is "${llmsContentType}" (should be text/plain or text/markdown).` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'high', message: `Missing /llms.txt file at ${origin}/llms.txt for LLM web crawlers.` });
        }
        geoScore += llmsPts;
        scoreBreakdown.push({
            id: 'geo_llms_txt',
            category: 'GEO',
            name: 'Domain Root /llms.txt Manifest (200 text/markdown)',
            earnedPoints: llmsPts,
            maxPoints: 25,
            status: llmsStatus,
            evidence: llmsOk ? `HTTP 200 returned at ${origin}/llms.txt (${llmsContentType || 'text/plain'}).` : `Missing /llms.txt at ${origin} (HTTP ${llmsRes.status === 'fulfilled' ? llmsRes.value.status : 'Failed'}).`,
        });

        // 2. AI Crawlers Allowed in /robots.txt (25 pts)
        const targetBots = ['GPTBot', 'OAI-SearchBot', 'Google-Extended', 'ClaudeBot', 'PerplexityBot'];
        const botAccess = {};
        targetBots.forEach((bot) => { botAccess[bot] = 'Allowed'; });

        if (robotsText) {
            const blocks = robotsText.split(/\n\s*\n/);
            for (const block of blocks) {
                const lines = block.split('\n').map((l) => l.trim());
                const agents = lines
                    .filter((l) => l.toLowerCase().startsWith('user-agent:'))
                    .map((l) => l.split(':')[1]?.trim().toLowerCase());
                const disallowsRoot = lines.some((l) => l.toLowerCase().replace(/\s+/g, '') === 'disallow:/');

                if (disallowsRoot) {
                    targetBots.forEach((bot) => {
                        if (agents.includes(bot.toLowerCase()) || agents.includes('*')) {
                            botAccess[bot] = 'Blocked';
                        }
                    });
                }
            }
        }

        const allowedBotCount = Object.values(botAccess).filter((s) => s === 'Allowed').length;
        const blockedBots = Object.entries(botAccess).filter(([, s]) => s === 'Blocked').map(([b]) => b);
        let botPts = 0;
        let botStatus = 'fail';

        if (allowedBotCount === 5) {
            botPts = 25;
            botStatus = 'pass';
        } else if (allowedBotCount >= 3) {
            botPts = 15;
            botStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'high', message: `robots.txt blocks AI search crawlers: ${blockedBots.join(', ')}.` });
        } else if (allowedBotCount >= 1) {
            botPts = 8;
            botStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'high', message: `robots.txt blocks most AI crawlers (${blockedBots.join(', ')}).` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'critical', message: `robots.txt blocks all major AI crawlers with Disallow: /.` });
        }
        geoScore += botPts;
        scoreBreakdown.push({
            id: 'geo_ai_crawlers',
            category: 'GEO',
            name: 'AI Crawlers Allowed in robots.txt',
            earnedPoints: botPts,
            maxPoints: 25,
            status: botStatus,
            evidence: `${allowedBotCount}/5 major AI search bots allowed (Allowed: ${Object.entries(botAccess).filter(([, s]) => s === 'Allowed').map(([b]) => b).join(', ') || 'None'}).`,
        });

        // 3. Substantive Server-Rendered (SSR) Word Count (20 pts)
        let wordCountPts = 0;
        let wordCountStatus = 'fail';
        if (wordCount >= 600) {
            wordCountPts = 20;
            wordCountStatus = 'pass';
        } else if (wordCount >= 350) {
            wordCountPts = 14;
            wordCountStatus = 'pass';
        } else if (wordCount >= 150) {
            wordCountPts = 8;
            wordCountStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'medium', message: `Low server-rendered text (${wordCount} words). Add more content for non-JS AI indexers.` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'high', message: `Critically low server-rendered text (${wordCount} words). Non-JS AI crawlers (Perplexity, ChatGPT) may see a blank page.` });
        }
        geoScore += wordCountPts;
        scoreBreakdown.push({
            id: 'geo_ssr_word_count',
            category: 'GEO',
            name: 'Substantive Server-Rendered Word Count',
            earnedPoints: wordCountPts,
            maxPoints: 20,
            status: wordCountStatus,
            evidence: `${wordCount} server-rendered words parsed in page body (ideal: 600+ words).`,
        });

        // 4. Brand / Entity Consistency Across Title, H1 & Schema (15 pts)
        const brandNormalized = targetBrand.toLowerCase();
        const inTitle = title.toLowerCase().includes(brandNormalized);
        const inH1 = h1s.some((h) => h.toLowerCase().includes(brandNormalized));
        const inSchema = JSON.stringify(rawSchemas || '').toLowerCase().includes(brandNormalized);
        const entityMatches = (inTitle ? 1 : 0) + (inH1 ? 1 : 0) + (inSchema ? 1 : 0);

        let entityPts = 0;
        let entityStatus = 'fail';
        if (entityMatches === 3) {
            entityPts = 15;
            entityStatus = 'pass';
        } else if (entityMatches === 2) {
            entityPts = 10;
            entityStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'medium', message: `Brand "${targetBrand}" matched in 2 of 3 core locations (${[inTitle && 'Title', inH1 && 'H1', inSchema && 'Schema'].filter(Boolean).join(', ')}).` });
        } else if (entityMatches === 1) {
            entityPts = 5;
            entityStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'high', message: `Brand "${targetBrand}" found only in 1 location. Harmonize brand across Title, H1, and Schema.` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'high', message: `Brand "${targetBrand}" not consistently identified in Title, H1, or structured schema.` });
        }
        geoScore += entityPts;
        scoreBreakdown.push({
            id: 'geo_brand_consistency',
            category: 'GEO',
            name: 'Brand Entity Consistency (Title, H1 & Schema)',
            earnedPoints: entityPts,
            maxPoints: 15,
            status: entityStatus,
            evidence: entityMatches > 0
                ? `Brand "${targetBrand}" identified in ${entityMatches}/3 locations: ${[inTitle && 'Title', inH1 && 'H1', inSchema && 'Schema'].filter(Boolean).join(', ')}.`
                : `Brand "${targetBrand}" not detected in Title, H1, or JSON-LD schema.`,
        });

        // 5. AI-Scored Factual Citability (15 pts AI)
        const citabilityScore = Math.min(15, Math.max(0, Math.round(aiEvaluation.factualCitabilityScore)));
        const citabilityStatus = citabilityScore >= 12 ? 'pass' : citabilityScore >= 7 ? 'partial' : 'fail';
        if (citabilityStatus === 'fail') {
            issues.push({ pillar: 'GEO', severity: 'medium', message: `AI evaluated factual citability as low: ${aiEvaluation.factualCitabilityReasoning}` });
        }
        geoScore += citabilityScore;
        scoreBreakdown.push({
            id: 'geo_ai_citability',
            category: 'GEO',
            name: 'AI-Scored Factual Citability & Data Density',
            earnedPoints: citabilityScore,
            maxPoints: 15,
            status: citabilityStatus,
            evidence: `${citabilityScore}/15 pts - ${aiEvaluation.factualCitabilityReasoning}`,
        });

        // -------------------------------------------------------------
        // Requirement 3: Overall Trifecta Readiness weighted average
        // Math.round(seoScore * 0.35 + aeoScore * 0.35 + geoScore * 0.30)
        // -------------------------------------------------------------
        const boundedSeo = Math.min(100, Math.max(0, seoScore));
        const boundedAeo = Math.min(100, Math.max(0, aeoScore));
        const boundedGeo = Math.min(100, Math.max(0, geoScore));
        const overallScore = Math.round(boundedSeo * 0.35 + boundedAeo * 0.35 + boundedGeo * 0.30);

        const finalReport = {
            url: targetUrl,
            seoScore: boundedSeo,
            aeoScore: boundedAeo,
            geoScore: boundedGeo,
            hasLlmsTxt,
            schemaTypes,
            issues,
        };

        if (skipSave) {
            return NextResponse.json({
                report: {
                    ...finalReport,
                    scoreBreakdown,
                    overallScore,
                },
                scoreBreakdown,
                overallScore,
                wordCount,
                hasSitemap,
                botAccess,
            });
        }

        // Save Project & AuditReport to Neon PostgreSQL
        const project = await prisma.project.upsert({
            where: { domain },
            update: { brandName: targetBrand },
            create: {
                name: targetBrand,
                domain,
                brandName: targetBrand,
            },
        });

        const report = await prisma.auditReport.create({
            data: {
                projectId: project.id,
                ...finalReport,
            },
        });

        return NextResponse.json({
            project,
            report: {
                ...report,
                scoreBreakdown,
                overallScore,
            },
            scoreBreakdown,
            overallScore,
            botAccess,
            wordCount,
            hasSitemap,
            sitemapUrlCount,
            discoveredUrls,
            configuredProviders: getConfiguredProviders(),
        });
    } catch (error) {
        console.error('Audit Error:', error);
        return NextResponse.json(
            { error: error.message || 'Internal Server Error' },
            { status: 500 }
        );
    }
}
