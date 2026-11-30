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

// Helper: Auto-infer Brand Name when left blank by user
function inferBrandName(brandNameInput, domain, $, rawSchemas, title) {
    if (brandNameInput && brandNameInput.trim().length > 0) {
        return brandNameInput.trim();
    }

    // 1. Check JSON-LD Schemas for Organization, Brand, WebSite, or publisher name
    if (Array.isArray(rawSchemas)) {
        for (const schema of rawSchemas) {
            const items = Array.isArray(schema) ? schema : schema['@graph'] || [schema];
            for (const item of items) {
                if (item?.name && typeof item.name === 'string') {
                    const type = String(item['@type'] || '');
                    if (/Organization|Brand|WebSite|LocalBusiness|EducationalOrganization|Corporation/i.test(type)) {
                        const candidate = item.name.trim();
                        if (candidate.length >= 2 && candidate.length < 50) return candidate;
                    }
                }
                if (item?.publisher?.name && typeof item.publisher.name === 'string') {
                    const candidate = item.publisher.name.trim();
                    if (candidate.length >= 2 && candidate.length < 50) return candidate;
                }
            }
        }
    }

    // 2. OpenGraph og:site_name
    const ogSiteName = $('meta[property="og:site_name"]').attr('content')?.trim();
    if (ogSiteName && ogSiteName.length >= 2 && ogSiteName.length < 50) {
        return ogSiteName;
    }

    // 3. Title tag prefix or suffix (e.g. "Pulse AI | Modern App" or "Dashboard - Pulse AI")
    if (title && title.includes('|')) {
        const parts = title.split('|').map((s) => s.trim()).filter(Boolean);
        const lastPart = parts[parts.length - 1];
        if (lastPart.length >= 2 && lastPart.length <= 30 && !/home|page|welcome|dashboard|index/i.test(lastPart)) {
            return lastPart;
        }
        const firstPart = parts[0];
        if (firstPart.length >= 2 && firstPart.length <= 30 && !/home|page|welcome|dashboard|index/i.test(firstPart)) {
            return firstPart;
        }
    } else if (title && (title.includes(' - ') || title.includes(' — ') || title.includes(' – '))) {
        const parts = title.split(/\s+[—–\-]\s+/).map((s) => s.trim()).filter(Boolean);
        const lastPart = parts[parts.length - 1];
        if (lastPart.length >= 2 && lastPart.length <= 30 && !/home|page|welcome|dashboard|index/i.test(lastPart)) {
            return lastPart;
        }
        const firstPart = parts[0];
        if (firstPart.length >= 2 && firstPart.length <= 30 && !/home|page|welcome|dashboard|index/i.test(firstPart)) {
            return firstPart;
        }
    }

    // 4. Domain hostname formatting (e.g. "pulse-ai-test-seo.vercel.app" -> "Pulse AI" or "Pulse AI Test SEO")
    const cleanHost = domain.replace(/\.(com|org|net|io|ai|app|co|dev|tech|xyz|in|us|uk|ca|gov|edu|me|so)(\.[a-z]{2})?$/i, '');
    const mainPart = cleanHost.split('.')[0] || domain;
    const formatted = mainPart
        .replace(/[-_]+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((w) => {
            if (/^(ai|seo|aeo|geo|api|llm|saas|app|io)$/i.test(w)) return w.toUpperCase();
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        })
        .join(' ');

    return formatted || domain;
}

// Helper: Score a sampled sitemap subpage for the 70/30 blending
function scoreSubpage(html, subUrl, origin, targetBrand, robotsText, hasRobots, hasSitemap, hasLlmsTxt) {
    try {
        const $ = cheerio.load(html);
        const title = $('title').first().text().trim();
        const metaDesc = $('meta[name="description"]').attr('content')?.trim() || '';
        const canonicalHref = $('link[rel="canonical"]').attr('href')?.trim() || '';
        const hasViewport = $('meta[name="viewport"]').length > 0;
        const hasOg = Boolean($('meta[property^="og:"]').length > 0 || $('meta[name^="twitter:"]').length > 0);

        const h1s = $('h1').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const h2s = $('h2').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const h3s = $('h3').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const allHeadings = [...h2s, ...h3s];

        const totalImages = $('img').length;
        const missingAltImages = $('img').filter((_, el) => !$(el).attr('alt') || $(el).attr('alt').trim() === '').length;
        const withAltImages = totalImages - missingAltImages;

        const $clean = cheerio.load(html);
        $clean('script, style, noscript, svg, nav, footer, header').remove();
        const bodyText = $clean('body').text().replace(/\s+/g, ' ').trim();
        const wordCount = bodyText ? bodyText.split(' ').filter(Boolean).length : 0;

        // Subpage On-Page SEO Score (out of 100)
        let seo = 0;
        // Title (25 pts)
        if (title.length >= 30 && title.length <= 65) seo += 25;
        else if (title.length > 0) seo += 15;
        // Meta desc (25 pts)
        if (metaDesc.length >= 100 && metaDesc.length <= 165) seo += 25;
        else if (metaDesc.length > 0) seo += 15;
        // Headings (20 pts: 15 for H1, 5 for H2/H3)
        if (h1s.length >= 1) seo += 15;
        if (allHeadings.length >= 1) seo += 5;
        // Image alt (15 pts)
        if (totalImages === 0 || missingAltImages === 0) seo += 15;
        else if (withAltImages / totalImages >= 0.7) seo += 10;
        else if (withAltImages > 0) seo += 5;
        // Content word count (15 pts)
        if (wordCount >= 600) seo += 15;
        else if (wordCount >= 300) seo += 10;
        else if (wordCount >= 150) seo += 5;

        // Subpage Technical SEO Score (out of 100)
        let techSeo = 20; // HTTP 200 connection verified
        // Canonical (20 pts)
        if (canonicalHref) techSeo += 20;
        // Root files (20 pts)
        if (hasRobots && hasSitemap) techSeo += 20;
        else if (hasRobots || hasSitemap) techSeo += 10;
        // Viewport + OG (20 pts: 10 each)
        if (hasViewport) techSeo += 10;
        if (hasOg) techSeo += 10;
        // Internal links (20 pts)
        const subLinks = $('a[href]').length;
        if (subLinks >= 3) techSeo += 20;
        else if (subLinks >= 1) techSeo += 12;

        // Subpage AEO Score (out of 100)
        const schemaTypes = [];
        $('script[type="application/ld+json"]').each((_, el) => {
            try {
                const json = JSON.parse($(el).html() || '{}');
                const items = Array.isArray(json) ? json : json['@graph'] || [json];
                items.forEach((item) => {
                    if (item?.['@type']) schemaTypes.push(String(item['@type']));
                });
            } catch { }
        });
        const richTypes = schemaTypes.filter((t) =>
            /FAQPage|QAPage|HowTo|Course|Article|BlogPosting|EducationalOrganization|Product|LocalBusiness|Service|Organization|SoftwareApplication/i.test(t)
        );
        let aeo = 0;
        // Schema (30 pts): 15 base + 15 rich
        if (schemaTypes.length > 0) aeo += 15;
        if (richTypes.length > 0) aeo += 15;
        // Question headings (20 pts)
        const qHeadings = allHeadings.filter((h) =>
            /^(who|what|where|when|why|how|can|does|is|are|which|should)\b/i.test(h) || h.endsWith('?')
        );
        if (qHeadings.length >= 3) aeo += 20;
        else if (qHeadings.length >= 1) aeo += 14;
        // Direct answers (20 pts)
        let directAnswers = 0;
        $('p').each((_, el) => {
            const words = $(el).text().trim().split(/\s+/).filter(Boolean).length;
            if (words >= 35 && words <= 70) directAnswers++;
        });
        if (directAnswers >= 2) aeo += 20;
        else if (directAnswers >= 1) aeo += 12;
        // Lists & tables (15 pts)
        const lists = $('ul, ol, dl').length;
        const tables = $('table').length;
        if (lists >= 2 || tables >= 1) aeo += 15;
        else if (lists === 1) aeo += 10;
        // Clarity heuristic (15 pts)
        aeo += directAnswers >= 1 ? 14 : (qHeadings.length >= 1 ? 10 : 7);

        // Subpage GEO Score (out of 100)
        let geo = 0;
        // llms.txt (25 pts)
        if (hasLlmsTxt) geo += 25;
        // AI crawlers (25 pts)
        geo += 25;
        // Word count (20 pts)
        if (wordCount >= 600) geo += 20;
        else if (wordCount >= 350) geo += 15;
        else if (wordCount >= 150) geo += 10;
        else geo += 5;
        // Brand consistency (15 pts)
        const brandNorm = (targetBrand || '').toLowerCase();
        const bInTitle = title.toLowerCase().includes(brandNorm);
        const bInH1 = h1s.some((h) => h.toLowerCase().includes(brandNorm));
        const bMatches = (bInTitle ? 1 : 0) + (bInH1 ? 1 : 0);
        if (bMatches >= 2) geo += 15;
        else if (bMatches === 1) geo += 10;
        else geo += 6;
        // Factual citability (15 pts)
        const numStats = (bodyText.match(/\b\d+(\.\d+)?%|\$\d+|\b\d{4}\b/g) || []).length;
        geo += numStats >= 3 ? 14 : (numStats >= 1 ? 10 : 6);

        return {
            url: subUrl,
            title: title || subUrl,
            seoScore: Math.min(100, Math.max(0, seo)),
            technicalSeoScore: Math.min(100, Math.max(0, techSeo)),
            aeoScore: Math.min(100, Math.max(0, aeo)),
            geoScore: Math.min(100, Math.max(0, geo)),
            wordCount,
        };
    } catch {
        return null;
    }
}

export async function POST(request) {
    try {
        const { url, brandName, skipSave, aiProvider, workspaceId, githubRepo } = await request.json();

        if (!url) {
            return NextResponse.json({ error: 'URL is required' }, { status: 400 });
        }

        const parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
        const targetUrl = parsedUrl.href;
        const origin = parsedUrl.origin;
        const domain = parsedUrl.hostname.replace(/^www\./, '');

        // Telemetry-aware Fetch Wrapper
        const crawlStartTime = Date.now();
        const timedFetch = async (fetchUrl, opts = {}) => {
            const start = performance.now();
            try {
                const res = await fetch(fetchUrl, {
                    ...opts,
                    headers: opts.headers || BROWSER_HEADERS,
                    signal: AbortSignal.timeout(opts.timeout || 8000),
                });
                const latencyMs = Math.round(performance.now() - start);
                const text = await res.text();
                const bytes = Buffer.byteLength(text, 'utf8');
                return {
                    status: 'fulfilled',
                    latencyMs,
                    bytes,
                    value: {
                        ok: res.ok,
                        status: res.status,
                        statusText: res.statusText || (res.ok ? 'OK' : 'Error'),
                        headers: res.headers,
                        text: async () => text,
                        _text: text,
                    },
                };
            } catch (err) {
                const latencyMs = Math.round(performance.now() - start);
                return {
                    status: 'rejected',
                    latencyMs,
                    bytes: 0,
                    reason: err,
                    value: {
                        ok: false,
                        status: 0,
                        statusText: 'Network / Timeout Error',
                        headers: new Headers(),
                        text: async () => '',
                        _text: '',
                    },
                };
            }
        };

        // Fetch main HTML, llms.txt, robots.txt, sitemap.xml, and schema.json in parallel with telemetry
        const [pageRes, llmsRes, robotsRes, sitemapRes, schemaJsonRes] = await Promise.all([
            timedFetch(targetUrl),
            timedFetch(`${origin}/llms.txt`, { timeout: 4000 }),
            timedFetch(`${origin}/robots.txt`, { timeout: 4000 }),
            timedFetch(`${origin}/sitemap.xml`, { timeout: 4000 }),
            timedFetch(`${origin}/schema.json`, { timeout: 4000 }),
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
                    .slice(0, 10);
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
            discoveredUrls = Array.from(internalSet).slice(0, 10);
        }

        // -------------------------------------------------------------
        // Extract Core Page Content & DOM Structures
        // -------------------------------------------------------------
        const title = $('title').first().text().trim();
        const metaDesc = $('meta[name="description"]').attr('content')?.trim() || '';
        const canonicalHref = $('link[rel="canonical"]').attr('href')?.trim() || '';
        const hasViewport = $('meta[name="viewport"]').length > 0;
        const hasOg = Boolean(
            $('meta[property^="og:"]').length > 0 ||
            $('meta[name^="twitter:"]').length > 0
        );

        const h1s = $('h1').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const h2s = $('h2').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const h3s = $('h3').map((_, el) => $(el).text().trim()).get().filter(Boolean);
        const allHeadings = [...h2s, ...h3s];

        const totalImages = $('img').length;
        const missingAltImages = $('img').filter((_, el) => !$(el).attr('alt') || $(el).attr('alt').trim() === '').length;
        const withAltImages = totalImages - missingAltImages;

        // Structured Schemas (from both HTML script tags and domain-root /schema.json)
        const schemaTypes = [];
        const rawSchemas = [];

        // 1. In-HTML LD+JSON
        $('script[type="application/ld+json"]').each((_, el) => {
            try {
                const json = JSON.parse($(el).html() || '{}');
                rawSchemas.push(json);
                const items = Array.isArray(json) ? json : json['@graph'] || [json];
                items.forEach((item) => {
                    if (item?.['@type']) schemaTypes.push(String(item['@type']));
                });
            } catch { }
        });

        // 2. Domain root /schema.json
        let hasRootSchemaJson = false;
        if (schemaJsonRes.status === 'fulfilled' && schemaJsonRes.value.ok) {
            try {
                const rootJsonText = await schemaJsonRes.value.text();
                const parsedRootJson = JSON.parse(rootJsonText);
                hasRootSchemaJson = true;
                rawSchemas.push(parsedRootJson);
                const items = Array.isArray(parsedRootJson) ? parsedRootJson : parsedRootJson['@graph'] || [parsedRootJson];
                items.forEach((item) => {
                    if (item?.['@type']) schemaTypes.push(String(item['@type']));
                });
            } catch { }
        }

        // Clean SSR Body Text
        const $clean = cheerio.load(html);
        $clean('script, style, noscript, svg, nav, footer, header').remove();
        const rawBodyText = $clean('body').text().replace(/\s+/g, ' ').trim();
        const rawSsrWordCount = rawBodyText ? rawBodyText.split(' ').filter(Boolean).length : 0;
        let wordCount = rawSsrWordCount;

        // Lists and tables
        let listCount = $('ul, ol, dl').length;
        let tableCount = $('table').length;

        // Direct answer paragraphs
        const directAnswerParagraphs = [];
        $('p').each((_, el) => {
            const pText = $(el).text().replace(/\s+/g, ' ').trim();
            const words = pText.split(' ').filter(Boolean).length;
            if (words >= 35 && words <= 70) {
                const prev = $(el).prev('h1, h2, h3, h4');
                if (prev.length > 0 || $(el).parent().find('h2, h3').length > 0) {
                    directAnswerParagraphs.push({ words, text: pText });
                }
            }
        });

        // -------------------------------------------------------------
        // Requirement 1: Rendered DOM Fallback (via Jina reader fallback)
        // -------------------------------------------------------------
        let isClientRendered = false;
        let renderedWordCount = 0;
        let jinaLatencyMs = 0;
        let jinaBytesFetched = 0;
        let jinaStatus = 0;
        let jinaDecision = 'Skipped (SSR word count >= 150 words)';

        if (rawSsrWordCount < 150) {
            const jinaStartTime = performance.now();
            try {
                const jinaRes = await fetch(`https://r.jina.ai/${targetUrl}`, {
                    headers: {
                        Accept: 'text/plain',
                        'User-Agent': BROWSER_HEADERS['User-Agent'],
                    },
                    signal: AbortSignal.timeout(8000),
                });
                jinaLatencyMs = Math.round(performance.now() - jinaStartTime);
                jinaStatus = jinaRes.status;
                if (jinaRes.ok) {
                    const jinaMarkdown = await jinaRes.text();
                    jinaBytesFetched = Buffer.byteLength(jinaMarkdown, 'utf8');
                    if (jinaMarkdown && jinaMarkdown.length > 100) {
                        isClientRendered = true;
                        const lines = jinaMarkdown.split('\n');
                        const jinaH1s = [];
                        const jinaH2s = [];
                        const jinaH3s = [];
                        let jinaLists = 0;
                        const jinaParagraphs = [];

                        for (const rawLine of lines) {
                            const line = rawLine.trim();
                            if (line.startsWith('# ')) {
                                jinaH1s.push(line.replace(/^#\s+/, '').trim());
                            } else if (line.startsWith('## ')) {
                                jinaH2s.push(line.replace(/^##\s+/, '').trim());
                            } else if (line.startsWith('### ')) {
                                jinaH3s.push(line.replace(/^###\s+/, '').trim());
                            } else if (/^[-*]\s+|\d+\.\s+/.test(line)) {
                                jinaLists++;
                            } else if (line.length > 0 && !line.startsWith('![')) {
                                const words = line.split(/\s+/).filter(Boolean).length;
                                if (words >= 35 && words <= 70) {
                                    jinaParagraphs.push({ words, text: line });
                                }
                            }
                        }

                        renderedWordCount = jinaMarkdown
                            .replace(/\[.*?\]\(.*?\)/g, '')
                            .split(/\s+/)
                            .filter(Boolean).length;

                        if (renderedWordCount > wordCount) {
                            wordCount = renderedWordCount;
                        }

                        jinaDecision = `Triggered for CSR (${rawSsrWordCount} SSR words). Headless DOM reader recovered ${renderedWordCount} rendered words.`;

                        // Supplement headings if empty in raw HTML
                        if (h1s.length === 0 && jinaH1s.length > 0) {
                            h1s.push(...jinaH1s);
                        }
                        if (h2s.length === 0 && jinaH2s.length > 0) {
                            h2s.push(...jinaH2s);
                        }
                        if (h3s.length === 0 && jinaH3s.length > 0) {
                            h3s.push(...jinaH3s);
                        }
                        allHeadings.length = 0;
                        allHeadings.push(...h2s, ...h3s);

                        if (listCount === 0 && jinaLists > 0) {
                            listCount = Math.min(10, Math.ceil(jinaLists / 3));
                        }
                        if (directAnswerParagraphs.length === 0 && jinaParagraphs.length > 0) {
                            directAnswerParagraphs.push(...jinaParagraphs);
                        }
                    } else {
                        jinaDecision = `Triggered (${rawSsrWordCount} words) but headless reader returned empty text.`;
                    }
                } else {
                    jinaDecision = `Triggered (${rawSsrWordCount} words) but headless reader returned HTTP ${jinaRes.status}.`;
                }
            } catch (jinaErr) {
                jinaLatencyMs = Math.round(performance.now() - jinaStartTime);
                jinaDecision = `Triggered (${rawSsrWordCount} words) but headless reader failed: ${jinaErr?.message}`;
                console.warn('Jina reader fallback fetch notice:', jinaErr?.message);
            }
        }

        // Question Headings (calculated after potential rendered DOM supplement)
        const questionHeadings = allHeadings.filter((h) =>
            /^(who|what|where|when|why|how|can|does|is|are|which|should)\b/i.test(h) || h.endsWith('?')
        );

        // -------------------------------------------------------------
        // Requirement 2: Auto-Infer Brand Name When Left Blank
        // -------------------------------------------------------------
        const targetBrand = inferBrandName(brandName, domain, $, rawSchemas, title);
        const wasBrandInferred = !brandName || brandName.trim().length === 0;

        // -------------------------------------------------------------
        // Pillar 1: On-Page SEO (100 pts deterministic)
        // -------------------------------------------------------------
        let seoScore = 0;

        // 1. Title Tag (25 pts: 25 pts for 30–65 chars, 15 pts if present outside range, 0 pts if missing)
        const titleLen = title.length;
        let titlePts = 0;
        let titleStatus = 'fail';
        if (titleLen >= 30 && titleLen <= 65) {
            titlePts = 25;
            titleStatus = 'pass';
        } else if (titleLen > 0) {
            titlePts = 15;
            titleStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Title length is ${titleLen} characters (aim for 30–65 characters for optimal SERP display).` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: 'Missing <title> tag in HTML head.' });
        }
        seoScore += titlePts;
        scoreBreakdown.push({
            id: 'seo_title_optimization',
            category: 'seo',
            name: 'Title Tag Optimization (30–65 chars)',
            earnedPoints: titlePts,
            maxPoints: 25,
            status: titleStatus,
            evidence: title ? `"${title.slice(0, 55)}${title.length > 55 ? '...' : ''}" (${titleLen} chars)` : 'No <title> tag found in HTML head.',
        });

        // 2. Meta Description (25 pts: 25 pts for 100–165 chars, 15 pts if present outside range, 0 pts if missing)
        const descLen = metaDesc.length;
        let descPts = 0;
        let descStatus = 'fail';
        if (descLen >= 100 && descLen <= 165) {
            descPts = 25;
            descStatus = 'pass';
        } else if (descLen > 0) {
            descPts = 15;
            descStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Meta description length is ${descLen} characters (ideal: 100–165 characters).` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: 'Missing meta description tag in HTML head.' });
        }
        seoScore += descPts;
        scoreBreakdown.push({
            id: 'seo_meta_description',
            category: 'seo',
            name: 'Meta Description Optimization (100–165 chars)',
            earnedPoints: descPts,
            maxPoints: 25,
            status: descStatus,
            evidence: metaDesc ? `"${metaDesc.slice(0, 55)}${metaDesc.length > 55 ? '...' : ''}" (${descLen} chars)` : 'No meta description tag found.',
        });

        // 3. Headings Hierarchy (20 pts: 15 pts for valid H1 + 5 pts for H2/H3 subheadings)
        let headingPts = 0;
        if (h1s.length === 1) {
            headingPts += 15;
        } else if (h1s.length > 1) {
            headingPts += 10;
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Found ${h1s.length} multiple <h1> headings (recommended: exactly 1 per page).` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: 'Missing primary <h1> heading on page.' });
        }

        if (allHeadings.length >= 1) {
            headingPts += 5;
        } else {
            issues.push({ pillar: 'SEO', severity: 'medium', message: 'Lacks supporting <h2> or <h3> subheadings.' });
        }

        const headingStatus = headingPts === 20 ? 'pass' : headingPts >= 10 ? 'partial' : 'fail';
        seoScore += headingPts;
        scoreBreakdown.push({
            id: 'seo_heading_hierarchy',
            category: 'seo',
            name: 'Headings Hierarchy (Single H1 + H2/H3 Subheadings)',
            earnedPoints: headingPts,
            maxPoints: 20,
            status: headingStatus,
            evidence: `Found ${h1s.length} H1 tag(s) (${h1s.length === 1 ? '15/15 pts' : h1s.length > 1 ? '10/15 pts' : '0/15 pts'}) and ${allHeadings.length} subheadings (${allHeadings.length > 0 ? '5/5 pts' : '0/5 pts'}).`,
        });

        // 4. Image Alt-Text Optimization (15 pts)
        let altPts = 0;
        let altStatus = 'fail';
        if (totalImages === 0 || missingAltImages === 0) {
            altPts = 15;
            altStatus = 'pass';
        } else if (withAltImages / totalImages >= 0.7) {
            altPts = 10;
            altStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'low', message: `${missingAltImages} of ${totalImages} image(s) are missing alt attributes.` });
        } else if (withAltImages > 0) {
            altPts = 5;
            altStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `${missingAltImages} of ${totalImages} image(s) are missing alt attributes.` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: 'All images are missing alt attributes.' });
        }
        seoScore += altPts;
        scoreBreakdown.push({
            id: 'seo_image_alt',
            category: 'seo',
            name: 'Image Alt-Text Optimization',
            earnedPoints: altPts,
            maxPoints: 15,
            status: altStatus,
            evidence: totalImages === 0 ? 'No images on page (full credit).' : `${withAltImages}/${totalImages} image(s) have alt attributes (${Math.round((withAltImages / totalImages) * 100)}%).`,
        });

        // 5. Content Depth & Readability (15 pts)
        let onPageWordsPts = 0;
        let onPageWordsStatus = 'fail';
        if (wordCount >= 600) {
            onPageWordsPts = 15;
            onPageWordsStatus = 'pass';
        } else if (wordCount >= 300) {
            onPageWordsPts = 10;
            onPageWordsStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'low', message: `Content length is ${wordCount} words (ideal: 600+ words for competitive search queries).` });
        } else if (wordCount >= 150) {
            onPageWordsPts = 5;
            onPageWordsStatus = 'partial';
            issues.push({ pillar: 'SEO', severity: 'medium', message: `Short page content (${wordCount} words). Add in-depth topical coverage.` });
        } else {
            issues.push({ pillar: 'SEO', severity: 'high', message: `Thin content detected (${wordCount} words).` });
        }
        seoScore += onPageWordsPts;
        scoreBreakdown.push({
            id: 'seo_content_readability',
            category: 'seo',
            name: 'Content Depth & Topical Coverage',
            earnedPoints: onPageWordsPts,
            maxPoints: 15,
            status: onPageWordsStatus,
            evidence: `${wordCount} words parsed in body content (${onPageWordsPts}/15 pts).`,
        });

        // -------------------------------------------------------------
        // Pillar 2: Technical SEO (100 pts deterministic)
        // -------------------------------------------------------------
        let technicalSeoScore = 0;

        // 1. HTTPS & 200 HTTP Status (20 pts)
        const isHttps = parsedUrl.protocol === 'https:';
        const is200 = pageRes.status === 'fulfilled' && pageRes.value.status >= 200 && pageRes.value.status < 300;
        let httpsPts = 0;
        let httpsStatus = 'fail';
        if (isHttps && is200) {
            httpsPts = 20;
            httpsStatus = 'pass';
        } else if (is200) {
            httpsPts = 10;
            httpsStatus = 'partial';
            issues.push({ pillar: 'Technical SEO', severity: 'high', message: 'Website uses unencrypted HTTP instead of HTTPS.' });
        } else {
            issues.push({ pillar: 'Technical SEO', severity: 'critical', message: `Target returned non-200 HTTP status (${pageRes.value?.status || 'Error'}).` });
        }
        technicalSeoScore += httpsPts;
        scoreBreakdown.push({
            id: 'tech_https_status',
            category: 'technical-seo',
            name: 'HTTPS Security & 200 OK Status',
            earnedPoints: httpsPts,
            maxPoints: 20,
            status: httpsStatus,
            evidence: isHttps ? `Secure HTTPS connection with HTTP 200 OK (${targetUrl}).` : `Insecure HTTP protocol or non-200 status code.`,
        });

        // 2. Canonical Link Tag (20 pts)
        let canonPts = 0;
        let canonStatus = 'fail';
        if (canonicalHref) {
            canonPts = 20;
            canonStatus = 'pass';
        } else {
            issues.push({ pillar: 'Technical SEO', severity: 'high', message: 'Missing canonical link tag (<link rel="canonical">) to prevent duplicate content indexing.' });
        }
        technicalSeoScore += canonPts;
        scoreBreakdown.push({
            id: 'tech_canonical_tag',
            category: 'technical-seo',
            name: 'Canonical URL Tag Implementation',
            earnedPoints: canonPts,
            maxPoints: 20,
            status: canonStatus,
            evidence: canonicalHref ? `Canonical tag correctly points to: ${canonicalHref}.` : 'Missing <link rel="canonical"> tag in HTML head.',
        });

        // 3. Root robots.txt & sitemap.xml Directives (20 pts: 10 pts each)
        let rootFilesPts = 0;
        const rootParts = [];
        if (hasRobots) {
            rootFilesPts += 10;
            rootParts.push('robots.txt present (200)');
        } else {
            rootParts.push('robots.txt missing');
            issues.push({ pillar: 'Technical SEO', severity: 'medium', message: `Missing /robots.txt at ${origin}/robots.txt.` });
        }
        if (hasSitemap) {
            rootFilesPts += 10;
            rootParts.push(`sitemap.xml discovered (${sitemapUrlCount} URLs)`);
        } else {
            rootParts.push('sitemap.xml missing');
            issues.push({ pillar: 'Technical SEO', severity: 'medium', message: `Missing /sitemap.xml at ${origin}/sitemap.xml.` });
        }
        const rootFilesStatus = rootFilesPts === 20 ? 'pass' : rootFilesPts >= 10 ? 'partial' : 'fail';
        technicalSeoScore += rootFilesPts;
        scoreBreakdown.push({
            id: 'tech_root_directives',
            category: 'technical-seo',
            name: 'Root robots.txt & sitemap.xml Directives',
            earnedPoints: rootFilesPts,
            maxPoints: 20,
            status: rootFilesStatus,
            evidence: `${rootFilesPts}/20 pts: ${rootParts.join(' | ')}.`,
        });

        // 4. Mobile Viewport & Social Meta Tags (20 pts: 10 pts each)
        let viewportOgPts = 0;
        const viewportOgParts = [];
        if (hasViewport) {
            viewportOgPts += 10;
            viewportOgParts.push('Mobile viewport meta tag configured');
        } else {
            viewportOgParts.push('Missing viewport meta tag');
            issues.push({ pillar: 'Technical SEO', severity: 'high', message: 'Missing <meta name="viewport"> tag for mobile responsiveness.' });
        }
        if (hasOg) {
            viewportOgPts += 10;
            viewportOgParts.push('OpenGraph social metadata configured');
        } else {
            viewportOgParts.push('Missing OpenGraph meta tags');
            issues.push({ pillar: 'Technical SEO', severity: 'low', message: 'Missing OpenGraph meta tags (og:title, og:image) for social scrapers.' });
        }
        const viewportOgStatus = viewportOgPts === 20 ? 'pass' : viewportOgPts >= 10 ? 'partial' : 'fail';
        technicalSeoScore += viewportOgPts;
        scoreBreakdown.push({
            id: 'tech_viewport_social',
            category: 'technical-seo',
            name: 'Mobile Viewport & OpenGraph Social Meta',
            earnedPoints: viewportOgPts,
            maxPoints: 20,
            status: viewportOgStatus,
            evidence: `${viewportOgPts}/20 pts: ${viewportOgParts.join(' | ')}.`,
        });

        // 5. Internal Link Architecture & Crawlability (20 pts)
        let internalLinksPts = 0;
        let internalLinksStatus = 'fail';
        if (discoveredUrls.length >= 3) {
            internalLinksPts = 20;
            internalLinksStatus = 'pass';
        } else if (discoveredUrls.length >= 1) {
            internalLinksPts = 12;
            internalLinksStatus = 'partial';
            issues.push({ pillar: 'Technical SEO', severity: 'low', message: `Few internal links (${discoveredUrls.length}) discovered on site.` });
        } else {
            issues.push({ pillar: 'Technical SEO', severity: 'medium', message: 'No internal links discovered across page or sitemap.' });
        }
        technicalSeoScore += internalLinksPts;
        scoreBreakdown.push({
            id: 'tech_internal_crawlability',
            category: 'technical-seo',
            name: 'Internal Link Architecture & Crawlability',
            earnedPoints: internalLinksPts,
            maxPoints: 20,
            status: internalLinksStatus,
            evidence: `${discoveredUrls.length} internal page links discovered on site for search crawler discovery.`,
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
Content Sample: ${rawBodyText.slice(0, 2200)}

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
            const statMatchesCount = (rawBodyText.match(/\b\d+(\.\d+)?%|\$\d+|\b\d{4}\b/g) || []).length;
            const hasGoodAnswers = directAnswerParagraphs.length > 0;
            aiEvaluation = {
                answerClarityScore: hasGoodAnswers ? 13 : (questionHeadings.length > 0 ? 10 : 7),
                answerClarityReasoning: hasGoodAnswers
                    ? `Found direct answer paragraphs structured for featured snippets and voice search.`
                    : (questionHeadings.length > 0
                        ? `Question headings exist, but answers could be more concise (aim for 40-60 words).`
                        : `Content lacks question-and-answer format for direct AI citations.`),
                factualCitabilityScore: statMatchesCount >= 4 ? 14 : (statMatchesCount >= 2 ? 10 : 6),
                factualCitabilityReasoning: statMatchesCount >= 2
                    ? `Found ${statMatchesCount} concrete statistics and numerical figures providing citation anchors for LLMs.`
                    : `Low numerical data points; adding verifiable statistics and metrics improves LLM citations.`,
            };
        }

        // -------------------------------------------------------------
        // Requirement 3B: AEO Readiness (85 pts deterministic + 15 pts AI)
        // -------------------------------------------------------------
        let aeoScore = 0;

        // 1. JSON-LD Base & Rich Schemas (30 pts: 15 base + 15 rich)
        const richTypes = schemaTypes.filter((t) =>
            /FAQPage|QAPage|HowTo|Course|Article|BlogPosting|EducationalOrganization|Product|LocalBusiness|Service|Organization|SoftwareApplication/i.test(t)
        );
        let schemaPts = 0;
        if (schemaTypes.length > 0) {
            schemaPts += 15;
        } else {
            issues.push({ pillar: 'AEO', severity: 'high', message: 'No JSON-LD structured schema detected in HTML head or root /schema.json.' });
        }

        if (richTypes.length > 0) {
            schemaPts += 15;
        } else if (schemaTypes.length > 0) {
            issues.push({ pillar: 'AEO', severity: 'medium', message: `Only basic schemas detected (${schemaTypes.join(', ')}). Add rich types like FAQPage, HowTo, Article, or Organization.` });
        }

        const schemaStatus = schemaPts === 30 ? 'pass' : schemaPts > 0 ? 'partial' : 'fail';
        aeoScore += schemaPts;
        scoreBreakdown.push({
            id: 'aeo_schema_total',
            category: 'aeo',
            name: 'JSON-LD Base & Rich Schemas (30 pts)',
            earnedPoints: schemaPts,
            maxPoints: 30,
            status: schemaStatus,
            evidence: schemaTypes.length > 0
                ? `Found ${schemaTypes.length} schema(s) (${schemaTypes.slice(0, 4).join(', ')})${hasRootSchemaJson ? ' (including /schema.json)' : ''}. Base: 15 pts | Rich types: ${richTypes.length > 0 ? `+15 pts (${richTypes.join(', ')})` : '+0 pts'}.`
                : 'Zero JSON-LD schemas detected in HTML or root /schema.json.',
        });

        // 2. Question-Formatted H2/H3 Headings (20 pts)
        let qHeadingPts = 0;
        let qHeadingStatus = 'fail';
        if (questionHeadings.length >= 3) {
            qHeadingPts = 20;
            qHeadingStatus = 'pass';
        } else if (questionHeadings.length >= 1) {
            qHeadingPts = 14;
            qHeadingStatus = 'partial';
            issues.push({ pillar: 'AEO', severity: 'medium', message: `Found ${questionHeadings.length} question heading(s). Add 3+ to capture People Also Ask and voice search.` });
        } else {
            issues.push({ pillar: 'AEO', severity: 'high', message: 'No question-formatted H2/H3 headings found (e.g. "What is...", "How to...").' });
        }
        aeoScore += qHeadingPts;
        scoreBreakdown.push({
            id: 'aeo_question_headings',
            category: 'aeo',
            name: 'Question-Formatted H2/H3 Headings',
            earnedPoints: qHeadingPts,
            maxPoints: 20,
            status: qHeadingStatus,
            evidence: questionHeadings.length > 0 ? `${questionHeadings.length} question heading(s) found (e.g. "${questionHeadings[0].slice(0, 45)}").` : 'Zero question-formatted headings detected.',
        });

        // 3. Concise 40-60 Word Direct-Answer Paragraphs (20 pts)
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
            category: 'aeo',
            name: 'Concise 40–60 Word Direct Answers',
            earnedPoints: directAnswerPts,
            maxPoints: 20,
            status: directAnswerStatus,
            evidence: directAnswerParagraphs.length > 0 ? `${directAnswerParagraphs.length} concise direct-answer paragraph(s) (avg ~${Math.round(directAnswerParagraphs.reduce((s, p) => s + p.words, 0) / directAnswerParagraphs.length)} words) detected.` : 'No 40–60 word direct-answer paragraphs found.',
        });

        // 4. Scannable Lists & Tables (15 pts)
        let listTablePts = 0;
        let listTableStatus = 'fail';
        if (listCount >= 2 || tableCount >= 1) {
            listTablePts = 15;
            listTableStatus = 'pass';
        } else if (listCount === 1) {
            listTablePts = 10;
            listTableStatus = 'partial';
            issues.push({ pillar: 'AEO', severity: 'low', message: 'Found only 1 list. Adding structured tables or comparison bullets improves snippet extraction.' });
        } else {
            issues.push({ pillar: 'AEO', severity: 'medium', message: 'No bulleted lists (<ul>/<ol>) or structured tables found.' });
        }
        aeoScore += listTablePts;
        scoreBreakdown.push({
            id: 'aeo_lists_tables',
            category: 'aeo',
            name: 'Scannable Lists & Structured Tables',
            earnedPoints: listTablePts,
            maxPoints: 15,
            status: listTableStatus,
            evidence: `Found ${listCount} list(s) (<ul>/<ol>) and ${tableCount} table(s).`,
        });

        // 5. AI-Scored Answer Clarity (15 pts AI)
        const clarityScore = Math.min(15, Math.max(0, Math.round(aiEvaluation.answerClarityScore)));
        const clarityStatus = clarityScore >= 12 ? 'pass' : clarityScore >= 7 ? 'partial' : 'fail';
        if (clarityStatus === 'fail') {
            issues.push({ pillar: 'AEO', severity: 'medium', message: `AI evaluated answer clarity as low: ${aiEvaluation.answerClarityReasoning}` });
        }
        aeoScore += clarityScore;
        scoreBreakdown.push({
            id: 'aeo_ai_clarity',
            category: 'aeo',
            name: 'AI-Scored Answer Clarity & Snippet Readiness',
            earnedPoints: clarityScore,
            maxPoints: 15,
            status: clarityStatus,
            evidence: `${clarityScore}/15 pts - ${aiEvaluation.answerClarityReasoning}`,
        });

        // -------------------------------------------------------------
        // Requirement 3C: GEO Authority (85 pts deterministic + 15 pts AI)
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
            llmsPts = 12;
            llmsStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'medium', message: `${origin}/llms.txt returned HTTP 200, but Content-Type is "${llmsContentType}" (should be text/plain or text/markdown).` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'high', message: `Missing /llms.txt file at ${origin}/llms.txt for LLM web crawlers.` });
        }
        geoScore += llmsPts;
        scoreBreakdown.push({
            id: 'geo_llms_txt',
            category: 'geo',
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
        } else if (allowedBotCount === 4) {
            botPts = 18;
            botStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'medium', message: `robots.txt blocks 1 AI search crawler (${blockedBots.join(', ')}).` });
        } else if (allowedBotCount >= 2) {
            botPts = 12;
            botStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'high', message: `robots.txt blocks AI crawlers: ${blockedBots.join(', ')}.` });
        } else if (allowedBotCount === 1) {
            botPts = 6;
            botStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'high', message: `robots.txt blocks most AI crawlers (${blockedBots.join(', ')}).` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'critical', message: `robots.txt blocks all major AI crawlers with Disallow: /.` });
        }
        geoScore += botPts;
        scoreBreakdown.push({
            id: 'geo_ai_crawlers',
            category: 'geo',
            name: 'AI Crawlers Allowed in robots.txt',
            earnedPoints: botPts,
            maxPoints: 25,
            status: botStatus,
            evidence: `${allowedBotCount}/5 major AI search bots allowed (Allowed: ${Object.entries(botAccess).filter(([, s]) => s === 'Allowed').map(([b]) => b).join(', ') || 'None'}).`,
        });

        // 3. Substantive Server-Rendered / Rendered Word Count (20 pts)
        let wordCountPts = 0;
        let wordCountStatus = 'fail';
        if (wordCount >= 600) {
            wordCountPts = 20;
            wordCountStatus = 'pass';
        } else if (wordCount >= 350) {
            wordCountPts = 15;
            wordCountStatus = 'pass';
        } else if (wordCount >= 150) {
            wordCountPts = 10;
            wordCountStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'medium', message: `Moderate text content (${wordCount} words). Add more in-depth content for AI citations.` });
        } else {
            wordCountPts = 5;
            wordCountStatus = 'fail';
            issues.push({ pillar: 'GEO', severity: 'high', message: `Low text content (${wordCount} words). AI crawlers need substantive text to generate citations.` });
        }

        // Apply 5 pt CSR indexing risk penalty if site is pure client-side rendered
        if (isClientRendered && rawSsrWordCount < 150) {
            wordCountPts = Math.max(5, wordCountPts - 5);
            issues.push({
                pillar: 'GEO',
                severity: 'medium',
                message: 'Client-Side Rendering (CSR) Indexing Risk: Content requires JavaScript execution. Non-JS AI crawlers (PerplexityBot, GPTBot) may experience delayed indexing (-5 pts).',
            });
        }

        geoScore += wordCountPts;
        scoreBreakdown.push({
            id: 'geo_ssr_word_count',
            category: 'geo',
            name: 'Substantive Word Count & Rendering Architecture',
            earnedPoints: wordCountPts,
            maxPoints: 20,
            status: wordCountStatus,
            evidence: isClientRendered
                ? `${wordCount} words detected via rendered DOM (${rawSsrWordCount} raw SSR words). 5 pt CSR penalty applied for non-JS bot indexing delay risk.`
                : `${wordCount} server-rendered words parsed in page body (ideal: 600+ words).`,
        });

        // 4. Brand / Entity Consistency Across Title, H1 & Schema (15 pts)
        const brandNormalized = targetBrand.toLowerCase();
        const brandWords = brandNormalized.split(/\s+/).filter((w) => w.length > 2);
        const inTitle = title.toLowerCase().includes(brandNormalized) || brandWords.some((w) => title.toLowerCase().includes(w));
        const inH1 = h1s.some((h) => h.toLowerCase().includes(brandNormalized) || brandWords.some((w) => h.toLowerCase().includes(w)));
        const inSchema = JSON.stringify(rawSchemas || '').toLowerCase().includes(brandNormalized) || brandWords.some((w) => JSON.stringify(rawSchemas || '').toLowerCase().includes(w));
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
            entityPts = 6;
            entityStatus = 'partial';
            issues.push({ pillar: 'GEO', severity: 'low', message: `Brand "${targetBrand}" found only in 1 location. Harmonize brand across Title, H1, and Schema.` });
        } else {
            issues.push({ pillar: 'GEO', severity: 'medium', message: `Brand "${targetBrand}" not consistently identified in Title, H1, or structured schema.` });
        }
        geoScore += entityPts;
        scoreBreakdown.push({
            id: 'geo_brand_consistency',
            category: 'geo',
            name: `Brand Entity Consistency (${targetBrand})`,
            earnedPoints: entityPts,
            maxPoints: 15,
            status: entityStatus,
            evidence: entityMatches > 0
                ? `Brand "${targetBrand}"${wasBrandInferred ? ' (auto-inferred)' : ''} identified in ${entityMatches}/3 locations: ${[inTitle && 'Title', inH1 && 'H1', inSchema && 'Schema'].filter(Boolean).join(', ')}.`
                : `Brand "${targetBrand}" not detected across Title, H1, or JSON-LD schema.`,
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
            category: 'geo',
            name: 'AI-Scored Factual Citability & Data Density',
            earnedPoints: citabilityScore,
            maxPoints: 15,
            status: citabilityStatus,
            evidence: `${citabilityScore}/15 pts - ${aiEvaluation.factualCitabilityReasoning}`,
        });

        // -------------------------------------------------------------
        // Requirement 4: Sample Top Sitemap Pages Automatically (70/30 Blending)
        // -------------------------------------------------------------
        const homeSeo = Math.min(100, Math.max(0, seoScore));
        const homeTechSeo = Math.min(100, Math.max(0, technicalSeoScore));
        const homeAeo = Math.min(100, Math.max(0, aeoScore));
        const homeGeo = Math.min(100, Math.max(0, geoScore));

        const subpagesToSample = discoveredUrls.filter((u) => u !== targetUrl && !u.endsWith('.xml')).slice(0, 3);
        let sampledSubpages = [];
        let finalSeo = homeSeo;
        let finalTechSeo = homeTechSeo;
        let finalAeo = homeAeo;
        let finalGeo = homeGeo;
        let subpageAvgScores = null;

        if (subpagesToSample.length > 0) {
            const subpagePromises = subpagesToSample.map(async (subUrl) => {
                try {
                    const res = await fetch(subUrl, { headers: BROWSER_HEADERS, signal: AbortSignal.timeout(6000) });
                    if (!res.ok) return null;
                    const subHtml = await res.text();
                    return scoreSubpage(subHtml, subUrl, origin, targetBrand, robotsText, hasRobots, hasSitemap, hasLlmsTxt);
                } catch {
                    return null;
                }
            });

            const subResults = await Promise.allSettled(subpagePromises);
            sampledSubpages = subResults
                .filter((r) => r.status === 'fulfilled' && r.value)
                .map((r) => r.value);

            if (sampledSubpages.length > 0) {
                const subAvgSeo = Math.round(sampledSubpages.reduce((s, p) => s + (p.seoScore || 0), 0) / sampledSubpages.length);
                const subAvgTechSeo = Math.round(sampledSubpages.reduce((s, p) => s + (p.technicalSeoScore || 0), 0) / sampledSubpages.length);
                const subAvgAeo = Math.round(sampledSubpages.reduce((s, p) => s + (p.aeoScore || 0), 0) / sampledSubpages.length);
                const subAvgGeo = Math.round(sampledSubpages.reduce((s, p) => s + (p.geoScore || 0), 0) / sampledSubpages.length);
                subpageAvgScores = {
                    seoScore: subAvgSeo,
                    technicalSeoScore: subAvgTechSeo,
                    aeoScore: subAvgAeo,
                    geoScore: subAvgGeo,
                };

                // 70% Homepage + 30% Subpages Average
                finalSeo = Math.round(homeSeo * 0.70 + subAvgSeo * 0.30);
                finalTechSeo = Math.round(homeTechSeo * 0.70 + subAvgTechSeo * 0.30);
                finalAeo = Math.round(homeAeo * 0.70 + subAvgAeo * 0.30);
                finalGeo = Math.round(homeGeo * 0.70 + subAvgGeo * 0.30);
            }
        }

        const boundedSeo = Math.min(100, Math.max(0, finalSeo));
        const boundedTechSeo = Math.min(100, Math.max(0, finalTechSeo));
        const boundedAeo = Math.min(100, Math.max(0, finalAeo));
        const boundedGeo = Math.min(100, Math.max(0, finalGeo));
        const overallScore = Math.round(boundedSeo * 0.25 + boundedTechSeo * 0.25 + boundedAeo * 0.25 + boundedGeo * 0.25);
        const blendFormula = sampledSubpages.length > 0
            ? '70% Homepage + 30% Subpages Average'
            : '100% Homepage (Single Page Audit)';

        const finalReport = {
            url: targetUrl,
            seoScore: boundedSeo,
            technicalSeoScore: boundedTechSeo,
            aeoScore: boundedAeo,
            geoScore: boundedGeo,
            hasLlmsTxt,
            schemaTypes,
            issues,
        };

        // -------------------------------------------------------------
        // Step Telemetry: crawlTrace
        // -------------------------------------------------------------
        const crawlTrace = [
            {
                step: 1,
                id: 'root_discovery',
                name: 'Root Domain & AI Bot Policy Discovery',
                url: `${origin}/robots.txt`,
                method: 'GET',
                status: robotsRes.value.status,
                statusText: robotsRes.value.ok ? '200 OK' : (robotsRes.value.status ? `${robotsRes.value.status} Missing` : 'Unreachable'),
                latencyMs: robotsRes.latencyMs,
                bytesFetched: robotsRes.bytes,
                userAgent: 'Mozilla/5.0 (Bot Policy Simulator)',
                timestamp: new Date(crawlStartTime).toISOString(),
                outcome: robotsRes.value.ok ? (allowedBotCount >= 4 ? 'success' : 'warning') : 'info',
                summary: robotsRes.value.ok
                    ? `robots.txt detected (${robotsRes.latencyMs}ms, ${robotsRes.bytes} B). Analyzed crawler rules for 5 major AI user-agents: ${allowedBotCount}/5 Allowed.`
                    : `No robots.txt detected at domain root (${robotsRes.latencyMs}ms). Search engines will default to open crawling.`,
                details: {
                    hasRobotsTxt: robotsRes.value.ok,
                    botAccess,
                    allowedBotCount,
                    blockedBots,
                    sitemapReferenced: /^Sitemap:\s*https?:\/\//im.test(robotsText),
                },
            },
            {
                step: 2,
                id: 'sitemap_sampling',
                name: 'XML Sitemap Discovery & Subpage Sampling',
                url: `${origin}/sitemap.xml`,
                method: 'GET',
                status: sitemapRes.value.status,
                statusText: sitemapRes.value.ok ? '200 OK' : (sitemapRes.value.status ? `${sitemapRes.value.status} Missing` : 'Unreachable'),
                latencyMs: sitemapRes.latencyMs,
                bytesFetched: sitemapRes.bytes,
                userAgent: BROWSER_HEADERS['User-Agent'],
                timestamp: new Date(crawlStartTime + robotsRes.latencyMs).toISOString(),
                outcome: hasSitemap ? 'success' : 'warning',
                summary: hasSitemap
                    ? `XML sitemap confirmed with ${sitemapUrlCount} page URLs. Sampled ${sampledSubpages.length} subpages for 70/30 blended scoring.`
                    : `XML sitemap missing at ${origin}/sitemap.xml. Extracted ${discoveredUrls.length} internal navigation fallback links.`,
                details: {
                    hasSitemap,
                    sitemapUrlCount,
                    sampledSubpagesCount: sampledSubpages.length,
                    sampledUrls: sampledSubpages.map((s) => s.url),
                    blendFormula,
                },
            },
            {
                step: 3,
                id: 'primary_html_dom',
                name: 'Primary HTML Fetch & DOM Evaluation',
                url: targetUrl,
                method: 'GET',
                status: pageRes.value.status,
                statusText: '200 OK',
                latencyMs: pageRes.latencyMs,
                bytesFetched: pageRes.bytes,
                userAgent: BROWSER_HEADERS['User-Agent'],
                timestamp: new Date(crawlStartTime + 25).toISOString(),
                outcome: 'success',
                summary: `Target HTML fetched in ${pageRes.latencyMs}ms (${pageRes.bytes} bytes). SSR word count: ${rawSsrWordCount} words. ${jinaDecision}`,
                details: {
                    ttfbMs: pageRes.latencyMs,
                    rawSsrWordCount,
                    wordCount,
                    isClientRendered,
                    renderedWordCount,
                    jinaStatus,
                    jinaLatencyMs,
                    jinaDecision,
                },
            },
            {
                step: 4,
                id: 'structured_signals',
                name: 'Structured Data, /llms.txt & Meta Signal Extraction',
                url: `${origin}/llms.txt`,
                method: 'GET',
                status: llmsRes.value.status,
                statusText: llmsRes.value.ok ? '200 OK' : `${llmsRes.value.status || 404} Missing`,
                latencyMs: llmsRes.latencyMs,
                bytesFetched: llmsRes.bytes,
                userAgent: BROWSER_HEADERS['User-Agent'],
                timestamp: new Date(crawlStartTime + 45).toISOString(),
                outcome: hasLlmsTxt ? 'success' : 'warning',
                summary: `/llms.txt: ${hasLlmsTxt ? 'Detected' : 'Missing'}. JSON-LD schemas: ${schemaTypes.length > 0 ? schemaTypes.join(', ') : 'None'}. Headings: ${h1s.length} H1, ${allHeadings.length} H2/H3.`,
                details: {
                    hasLlmsTxt,
                    schemaTypes,
                    hasRootSchemaJson,
                    h1Count: h1s.length,
                    h2h3Count: allHeadings.length,
                    titleLength: title.length,
                    metaDescriptionLength: metaDesc.length,
                    canonicalHref: canonicalHref || 'None',
                    openGraphPresent: hasOg,
                },
            },
            {
                step: 5,
                id: 'deterministic_scoring',
                name: 'Deterministic Weighted Scoring & GEO Citation Check',
                url: targetUrl,
                method: 'INTERNAL',
                status: 200,
                statusText: 'Calculated',
                latencyMs: Math.max(8, Math.round(Date.now() - crawlStartTime - (pageRes.latencyMs || 0))),
                bytesFetched: 0,
                userAgent: 'Trifecta Engine 2.0',
                timestamp: new Date().toISOString(),
                outcome: 'success',
                summary: `Scored all 4 search pillars: SEO (${boundedSeo}/100), Tech SEO (${boundedTechSeo}/100), AEO (${boundedAeo}/100), GEO (${boundedGeo}/100) -> Overall ${overallScore}/100. Brand: "${targetBrand}".`,
                details: {
                    overallScore,
                    seoScore: boundedSeo,
                    technicalSeoScore: boundedTechSeo,
                    aeoScore: boundedAeo,
                    geoScore: boundedGeo,
                    inferredBrand: targetBrand,
                    wasBrandInferred,
                },
            },
        ];

        // -------------------------------------------------------------
        // Automated GEO Citation Readiness Evaluation
        // -------------------------------------------------------------
        const numStats = (rawBodyText.match(/\b\d+(\.\d+)?%|\$\d+|\b\d{4}\b/g) || []).length;
        const brandInTitle = title.toLowerCase().includes(targetBrand.toLowerCase());
        const brandInH1 = h1s.some((h) => h.toLowerCase().includes(targetBrand.toLowerCase()));
        const citationScore = Math.min(
            100,
            Math.round(
                (hasLlmsTxt ? 25 : 0) +
                (allowedBotCount === 5 ? 25 : allowedBotCount * 4) +
                (schemaTypes.length > 0 ? 20 : 0) +
                (numStats >= 3 ? 15 : numStats >= 1 ? 10 : 5) +
                (brandInTitle || brandInH1 ? 15 : 8)
            )
        );

        const candidateQuotes = [];
        directAnswerParagraphs.forEach((p) => {
            if (candidateQuotes.length < 4 && p.text.length >= 50) {
                candidateQuotes.push(p.text);
            }
        });
        if (candidateQuotes.length === 0 && rawBodyText.length > 60) {
            const sentences = rawBodyText.match(/[^.!?]+[.!?]+/g) || [];
            sentences.slice(0, 3).forEach((s) => {
                const clean = s.trim();
                if (clean.length >= 40 && clean.length <= 180) candidateQuotes.push(clean);
            });
        }

        const geoCitationCheck = {
            citationScore,
            readinessLevel: citationScore >= 75 ? 'High' : citationScore >= 50 ? 'Moderate' : 'Needs Optimization',
            brandName: targetBrand,
            domain,
            targetUrl,
            factDensity: `${numStats} verifiable statistics detected`,
            statsCount: numStats,
            llmCrawlerAccess: `${allowedBotCount}/5 Allowed`,
            botAccess,
            hasLlmsTxt,
            hasSchemas: schemaTypes.length > 0,
            schemaTypes,
            brandConsistency: brandInTitle && brandInH1 ? 'Strong' : (brandInTitle || brandInH1 ? 'Moderate' : 'Unspecified in Headings'),
            citationHooks: candidateQuotes,
            recommendedPrompts: [
                `What is ${targetBrand} and what solutions or services does it offer?`,
                `How does ${targetBrand} compare with other alternatives in its industry?`,
                `What are the technical specifications, pricing, or key advantages of ${targetBrand}?`,
            ],
        };

        // -------------------------------------------------------------
        // Automated Blockers & Gaps Classification
        // -------------------------------------------------------------
        const blockersAndGaps = scoreBreakdown
            .filter((item) => item.status !== 'pass' || item.earnedPoints < item.maxPoints)
            .map((item) => {
                const potentialGain = item.maxPoints - item.earnedPoints;
                const severity = potentialGain >= 20 ? 'CRITICAL' : potentialGain >= 10 ? 'MODERATE' : 'ENHANCEMENT';
                return {
                    id: item.id,
                    name: item.name,
                    category: item.category,
                    severity,
                    earnedPoints: item.earnedPoints,
                    maxPoints: item.maxPoints,
                    potentialGain,
                    status: item.status,
                    evidence: item.evidence,
                    recommendation:
                        issues.find((i) => i.message && (i.message.toLowerCase().includes(item.name.toLowerCase().split(' ')[0]) || item.evidence.includes(i.message)))?.message ||
                        `Optimize ${item.name} to earn up to +${potentialGain} points across search algorithms.`,
                };
            })
            .sort((a, b) => b.potentialGain - a.potentialGain);

        // -------------------------------------------------------------
        // Automated Initial Candidate Patches for Analyst Review
        // -------------------------------------------------------------
        const analystQueue = [
            {
                id: 'patch-robots',
                title: 'AI Crawler Policy (public/robots.txt)',
                targetFile: 'public/robots.txt',
                category: 'GEO & Crawlability',
                severity: allowedBotCount === 5 ? 'enhancement' : 'critical',
                status: 'pending',
                impact: '+25 pts GEO Authority & Bot Access',
                explanation: 'Grants explicit indexing access to GPTBot, OAI-SearchBot, ClaudeBot, and PerplexityBot so AI models can quote your site.',
                currentSnippet: robotsText ? robotsText.slice(0, 300) : 'Missing robots.txt (404 Not Found)',
                fixedSnippet: `User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: Google-Extended\nAllow: /\n\nUser-agent: ClaudeBot\nAllow: /\n\nUser-agent: PerplexityBot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
            },
            {
                id: 'patch-llmstxt',
                title: 'AI Documentation Manifest (public/llms.txt)',
                targetFile: 'public/llms.txt',
                category: 'GEO Authority',
                severity: hasLlmsTxt ? 'enhancement' : 'critical',
                status: 'pending',
                impact: '+25 pts GEO Authority',
                explanation: 'Publishes an llmstxt.org compliant markdown manifest tailored for LLM context windows and citation retrieval.',
                currentSnippet: hasLlmsTxt ? `Detected at ${origin}/llms.txt` : 'Missing /llms.txt (404 Not Found)',
                fixedSnippet: `# ${targetBrand}\n\n> ${metaDesc || `${targetBrand} provides modern high-performance solutions and search intelligence.`}\n\n## Core Resources\n- [Homepage](${origin}/): Primary platform overview and features.\n${discoveredUrls.slice(0, 4).map((u) => `- [${u.split('/').filter(Boolean).pop() || 'Resource'}](${u}): Key documentation and platform capabilities.`).join('\n')}\n\n## Documentation & Technical Context\n- [Sitemap](${origin}/sitemap.xml): Machine-readable index of site pages.\n- [Structured Data](${origin}/schema.json): Entity graph and semantic definitions.\n`,
            },
            {
                id: 'patch-schema',
                title: 'Structured JSON-LD Schema (public/schema.json)',
                targetFile: 'public/schema.json',
                category: 'AEO Readiness',
                severity: schemaTypes.length > 0 ? 'enhancement' : 'critical',
                status: 'pending',
                impact: '+30 pts AEO Structured Schemas',
                explanation: 'Declares unambiguous Organization and WebSite entity definitions required for answer engine knowledge graphs.',
                currentSnippet: schemaTypes.length > 0 ? `Current schemas: ${schemaTypes.join(', ')}` : 'Missing JSON-LD structured data',
                fixedSnippet: JSON.stringify(
                    {
                        '@context': 'https://schema.org',
                        '@graph': [
                            {
                                '@type': 'Organization',
                                '@id': `${origin}/#organization`,
                                name: targetBrand,
                                url: origin,
                                description: metaDesc || `Official platform for ${targetBrand}`,
                            },
                            {
                                '@type': 'WebSite',
                                '@id': `${origin}/#website`,
                                url: origin,
                                name: targetBrand,
                                publisher: { '@id': `${origin}/#organization` },
                            },
                        ],
                    },
                    null,
                    2
                ),
            },
            {
                id: 'patch-sitemap',
                title: 'Production XML Sitemap (public/sitemap.xml)',
                targetFile: 'public/sitemap.xml',
                category: 'Technical SEO',
                severity: hasSitemap ? 'enhancement' : 'critical',
                status: 'pending',
                impact: '+20 pts Technical SEO',
                explanation: 'Provides search crawlers with a comprehensive machine-readable index of discovered site URLs with lastmod tags.',
                currentSnippet: hasSitemap ? `Sitemap found with ${sitemapUrlCount} URLs` : 'Missing XML sitemap',
                fixedSnippet: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${origin}/</loc>\n    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n${discoveredUrls.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${new Date().toISOString().split('T')[0]}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`).join('\n')}\n</urlset>`,
            },
            {
                id: 'patch-meta',
                title: 'Head Metadata & Canonical Optimization (<head>)',
                targetFile: '<head> / src/app/layout.js',
                category: 'On-Page SEO',
                severity: title.length >= 30 && title.length <= 65 && metaDesc.length >= 100 ? 'enhancement' : 'critical',
                status: 'pending',
                impact: '+25 pts On-Page SEO',
                explanation: 'Sets optimized title length (30-65 chars), descriptive meta tag (100-165 chars), canonical link, and OpenGraph tags.',
                currentSnippet: `<title>${title || 'Missing'}</title>\n<meta name="description" content="${metaDesc || 'Missing'}" />\n<link rel="canonical" href="${canonicalHref || 'Missing'}" />`,
                fixedSnippet: `<title>${title.length >= 30 && title.length <= 65 ? title : `${targetBrand} — Official Platform & Features`}</title>\n<meta name="description" content="${metaDesc.length >= 100 && metaDesc.length <= 165 ? metaDesc : `Discover ${targetBrand}. Explore high-performance solutions, technical documentation, and core platform capabilities.`}" />\n<link rel="canonical" href="${targetUrl}" />\n<meta property="og:title" content="${title || targetBrand}" />\n<meta property="og:description" content="${metaDesc || `Discover ${targetBrand}`}" />\n<meta property="og:type" content="website" />\n<meta property="og:url" content="${targetUrl}" />`,
            },
        ];

        if (skipSave) {
            return NextResponse.json({
                report: {
                    ...finalReport,
                    technicalSeoScore: boundedTechSeo,
                    scoreBreakdown,
                    overallScore,
                    homeScores: { seoScore: homeSeo, technicalSeoScore: homeTechSeo, aeoScore: homeAeo, geoScore: homeGeo },
                    subpageAvgScores,
                    sampledSubpages,
                    blendFormula,
                    crawlTrace,
                    geoCitationCheck,
                    blockersAndGaps,
                    analystQueue,
                },
                technicalSeoScore: boundedTechSeo,
                scoreBreakdown,
                overallScore,
                wordCount,
                rawSsrWordCount,
                renderedWordCount,
                isClientRendered,
                hasSitemap,
                sitemapUrlCount,
                discoveredUrls,
                sampledSubpages,
                homeScores: { seoScore: homeSeo, technicalSeoScore: homeTechSeo, aeoScore: homeAeo, geoScore: homeGeo },
                subpageAvgScores,
                blendFormula,
                inferredBrand: targetBrand,
                botAccess,
                crawlTrace,
                geoCitationCheck,
                blockersAndGaps,
                analystQueue,
            });
        }

        // Save Project & AuditReport to Neon PostgreSQL (Single-Entry Project Registry)
        const activeWsId = workspaceId || 'default-workspace';
        await prisma.workspace.upsert({
            where: { slug: 'default-workspace' },
            update: {},
            create: { id: 'default-workspace', name: 'Default Workspace', slug: 'default-workspace' },
        });

        const project = await prisma.project.upsert({
            where: {
                workspaceId_url: {
                    workspaceId: activeWsId,
                    url: targetUrl,
                },
            },
            update: {
                name: targetBrand,
                brandName: targetBrand,
                domain,
                ...(githubRepo ? { githubRepo } : {}),
                updatedAt: new Date(),
            },
            create: {
                workspaceId: activeWsId,
                url: targetUrl,
                domain,
                name: targetBrand,
                brandName: targetBrand,
                githubRepo: githubRepo || null,
            },
        });

        const report = await prisma.auditReport.create({
            data: {
                projectId: project.id,
                ...finalReport,
                scoreBreakdown,
                crawlTrace,
                blockers: blockersAndGaps,
                analystQueue,
                geoCitationCheck,
            },
        });

        return NextResponse.json({
            project,
            report: {
                ...report,
                technicalSeoScore: boundedTechSeo,
                scoreBreakdown,
                overallScore,
                homeScores: { seoScore: homeSeo, technicalSeoScore: homeTechSeo, aeoScore: homeAeo, geoScore: homeGeo },
                subpageAvgScores,
                sampledSubpages,
                blendFormula,
                crawlTrace,
                geoCitationCheck,
                blockersAndGaps,
                analystQueue,
            },
            technicalSeoScore: boundedTechSeo,
            scoreBreakdown,
            overallScore,
            botAccess,
            wordCount,
            rawSsrWordCount,
            renderedWordCount,
            isClientRendered,
            hasSitemap,
            sitemapUrlCount,
            discoveredUrls,
            sampledSubpages,
            homeScores: { seoScore: homeSeo, technicalSeoScore: homeTechSeo, aeoScore: homeAeo, geoScore: homeGeo },
            subpageAvgScores,
            blendFormula,
            inferredBrand: targetBrand,
            configuredProviders: getConfiguredProviders(),
            crawlTrace,
            geoCitationCheck,
            blockersAndGaps,
            analystQueue,
        });
    } catch (error) {
        console.error('Audit Error:', error);
        return NextResponse.json(
            { error: error.message || 'Internal Server Error' },
            { status: 500 }
        );
    }
}
