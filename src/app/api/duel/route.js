import { NextResponse } from 'next/server';

function normalizeUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function extractDomain(urlStr) {
    try {
        const u = new URL(urlStr);
        return u.hostname.replace(/^www\./i, '');
    } catch {
        return urlStr;
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const rawMyUrl = body.myUrl || body.targetUrl || '';
        const rawRivalUrl = body.rivalUrl || body.competitorUrl || '';
        const aiEngine = body.aiEngine || body.selectedAiEngine || 'auto';

        if (!rawMyUrl || !rawRivalUrl) {
            return NextResponse.json(
                { error: 'Both Target Website URL (myUrl) and Competitor URL (rivalUrl) are required.' },
                { status: 400 }
            );
        }

        const myUrl = normalizeUrl(rawMyUrl);
        const rivalUrl = normalizeUrl(rawRivalUrl);

        // Fetch audit reports for both sites in parallel
        const auditEndpoint = new URL('/api/audit', request.url).toString();

        const [myRes, rivalRes] = await Promise.all([
            fetch(auditEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: myUrl, aiProvider: aiEngine }),
            }),
            fetch(auditEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: rivalUrl, aiProvider: aiEngine }),
            }),
        ]);

        const [myData, rivalData] = await Promise.all([myRes.json(), rivalRes.json()]);

        if (!myRes.ok) {
            return NextResponse.json(
                { error: `Target audit failed: ${myData.error || myRes.statusText}` },
                { status: myRes.status }
            );
        }
        if (!rivalRes.ok) {
            return NextResponse.json(
                { error: `Competitor audit failed: ${rivalData.error || rivalRes.statusText}` },
                { status: rivalRes.status }
            );
        }

        const myRep = myData.report || myData.scores || myData;
        const rivalRep = rivalData.report || rivalData.scores || rivalData;
        const myDomain = myData.project?.domain || extractDomain(myUrl);
        const rivalDomain = rivalData.project?.domain || extractDomain(rivalUrl);

        const mySeo = myRep.seoScore ?? 0;
        const myTechSeo = myRep.technicalSeoScore ?? myRep.techScore ?? 0;
        const myAeo = myRep.aeoScore ?? 0;
        const myGeo = myRep.geoScore ?? 0;

        const rivalSeo = rivalRep.seoScore ?? 0;
        const rivalTechSeo = rivalRep.technicalSeoScore ?? rivalRep.techScore ?? 0;
        const rivalAeo = rivalRep.aeoScore ?? 0;
        const rivalGeo = rivalRep.geoScore ?? 0;

        const myTotal = mySeo + myTechSeo + myAeo + myGeo;
        const rivalTotal = rivalSeo + rivalTechSeo + rivalAeo + rivalGeo;
        const combinedSum = myTotal + rivalTotal;
        const spread = Math.abs(myTotal - rivalTotal);
        const mySharePct = combinedSum > 0 ? Math.round((myTotal / combinedSum) * 100) : 50;
        const rivalSharePct = 100 - mySharePct;

        const winner = myTotal > rivalTotal ? 'me' : rivalTotal > myTotal ? 'rival' : 'tie';

        // 4-Pillar Comparison
        const pillarComparison = [
            {
                id: 'seo',
                label: 'On-Page SEO',
                mine: mySeo,
                theirs: rivalSeo,
                delta: mySeo - rivalSeo,
                tone: 'indigo',
                description: 'Titles, meta tags, headings, content depth & images',
            },
            {
                id: 'technical-seo',
                label: 'Technical SEO',
                mine: myTechSeo,
                theirs: rivalTechSeo,
                delta: myTechSeo - rivalTechSeo,
                tone: 'violet',
                description: 'HTTPS, canonical tag, robots.txt, sitemaps & crawlability',
            },
            {
                id: 'aeo',
                label: 'AEO Readiness',
                mine: myAeo,
                theirs: rivalAeo,
                delta: myAeo - rivalAeo,
                tone: 'sky',
                description: 'JSON-LD schema markup, question headings & direct answers',
            },
            {
                id: 'geo',
                label: 'GEO Authority',
                mine: myGeo,
                theirs: rivalGeo,
                delta: myGeo - rivalGeo,
                tone: 'emerald',
                description: '/llms.txt manifest, AI crawler access & factual citability',
            },
        ];

        // Detailed check-by-check comparison across score breakdown items
        const myBreakdown = Array.isArray(myData.scoreBreakdown)
            ? myData.scoreBreakdown
            : Array.isArray(myRep.scoreBreakdown)
            ? myRep.scoreBreakdown
            : [];
        const rivalBreakdown = Array.isArray(rivalData.scoreBreakdown)
            ? rivalData.scoreBreakdown
            : Array.isArray(rivalRep.scoreBreakdown)
            ? rivalRep.scoreBreakdown
            : [];

        const rivalCheckMap = new Map();
        rivalBreakdown.forEach((chk) => {
            if (chk.id) rivalCheckMap.set(chk.id, chk);
        });

        const checkComparisons = [];
        const competitiveGaps = [];

        myBreakdown.forEach((myChk) => {
            const rivalChk = rivalCheckMap.get(myChk.id);
            if (!rivalChk) return;

            const myPts = myChk.earnedPoints ?? 0;
            const rivalPts = rivalChk.earnedPoints ?? 0;
            const maxPts = myChk.maxPoints || 25;
            const pointDeficit = rivalPts - myPts; // > 0 means rival is ahead

            const itemComp = {
                id: myChk.id,
                name: myChk.name,
                category: myChk.category,
                maxPoints: maxPts,
                myPoints: myPts,
                rivalPoints: rivalPts,
                myStatus: myChk.status,
                rivalStatus: rivalChk.status,
                myEvidence: myChk.evidence,
                rivalEvidence: rivalChk.evidence,
                pointDeficit,
            };
            checkComparisons.push(itemComp);

            // Determine if this constitutes a competitive gap or first-mover opportunity
            if (pointDeficit >= 25) {
                // CRITICAL DEFICIT
                competitiveGaps.push({
                    id: myChk.id,
                    name: myChk.name,
                    category: myChk.category,
                    tier: 'CRITICAL DEFICIT',
                    tierWeight: 3,
                    deficit: pointDeficit,
                    potentialGain: maxPts - myPts,
                    yourValue: `${myPts}/${maxPts} pts (${myChk.evidence || myChk.status})`,
                    rivalValue: `${rivalPts}/${maxPts} pts (${rivalChk.evidence || rivalChk.status})`,
                    whyItMatters: `${rivalDomain} holds a massive +${pointDeficit} pt lead on this signal, capturing significantly higher visibility in search and AI engine rankings.`,
                    actionPlan: getActionPlan(myChk.id, myDomain, rivalDomain),
                    fixType: getFixType(myChk.id),
                });
            } else if (pointDeficit >= 10) {
                // MODERATE GAP
                competitiveGaps.push({
                    id: myChk.id,
                    name: myChk.name,
                    category: myChk.category,
                    tier: 'MODERATE GAP',
                    tierWeight: 2,
                    deficit: pointDeficit,
                    potentialGain: maxPts - myPts,
                    yourValue: `${myPts}/${maxPts} pts (${myChk.evidence || myChk.status})`,
                    rivalValue: `${rivalPts}/${maxPts} pts (${rivalChk.evidence || rivalChk.status})`,
                    whyItMatters: `${rivalDomain} is outscoring you by +${pointDeficit} pts here, eroding your search ranking and AI answer snippet share.`,
                    actionPlan: getActionPlan(myChk.id, myDomain, rivalDomain),
                    fixType: getFixType(myChk.id),
                });
            } else if (myPts < maxPts && rivalPts < maxPts) {
                // BOTH SITES DEFICIENT -> FIRST-MOVER OPPORTUNITY
                const potentialGain = maxPts - myPts;
                if (potentialGain >= 10) {
                    competitiveGaps.push({
                        id: myChk.id,
                        name: myChk.name,
                        category: myChk.category,
                        tier: 'QUICK WIN / FIRST-MOVER OPPORTUNITY',
                        tierWeight: 1,
                        deficit: pointDeficit,
                        potentialGain,
                        yourValue: `${myPts}/${maxPts} pts (Unclaimed)`,
                        rivalValue: `${rivalPts}/${maxPts} pts (Unclaimed by ${rivalDomain})`,
                        whyItMatters: `Neither you nor ${rivalDomain} have fully captured these +${potentialGain} points. Implementing this now gives you an immediate competitive edge!`,
                        actionPlan: getActionPlan(myChk.id, myDomain, rivalDomain),
                        fixType: getFixType(myChk.id),
                    });
                }
            }
        });

        // Additional signal-level checks:
        // 1. /llms.txt check
        if (!myRep.hasLlmsTxt && rivalRep.hasLlmsTxt) {
            const exists = competitiveGaps.some((g) => g.id === 'geo_llms_txt');
            if (!exists) {
                competitiveGaps.push({
                    id: 'geo_llms_txt',
                    name: 'Domain Root /llms.txt Manifest',
                    category: 'geo',
                    tier: 'CRITICAL DEFICIT',
                    tierWeight: 3,
                    deficit: 25,
                    potentialGain: 25,
                    yourValue: 'Missing /llms.txt',
                    rivalValue: `Published by ${rivalDomain}`,
                    whyItMatters: `${rivalDomain} publishes /llms.txt, allowing LLM search crawlers (Perplexity, ChatGPT Search, Claude) to ingest structured content directly.`,
                    actionPlan: `Deploy an authoritative /llms.txt to ${myDomain}/llms.txt detailing core services, APIs, and key pages.`,
                    fixType: 'llms',
                });
            }
        } else if (!myRep.hasLlmsTxt && !rivalRep.hasLlmsTxt) {
            const exists = competitiveGaps.some((g) => g.id === 'geo_llms_txt');
            if (!exists) {
                competitiveGaps.push({
                    id: 'geo_llms_txt',
                    name: 'Domain Root /llms.txt Manifest',
                    category: 'geo',
                    tier: 'QUICK WIN / FIRST-MOVER OPPORTUNITY',
                    tierWeight: 1,
                    deficit: 0,
                    potentialGain: 25,
                    yourValue: 'Missing /llms.txt',
                    rivalValue: 'Missing on competitor too',
                    whyItMatters: `Neither site publishes /llms.txt. Be the first mover in your niche to unlock instant +25 GEO points and direct AI citations!`,
                    actionPlan: `Generate and deploy /llms.txt via Auto Tech Fixer to outrank ${rivalDomain} in AI search engines.`,
                    fixType: 'llms',
                });
            }
        }

        // 2. Structured JSON-LD Schemas check
        const mySchemas = myRep.schemaTypes || [];
        const rivalSchemas = rivalRep.schemaTypes || [];
        if (mySchemas.length < rivalSchemas.length) {
            const missingTypes = rivalSchemas.filter((s) => !mySchemas.includes(s));
            const exists = competitiveGaps.some((g) => g.id === 'aeo_schema_total');
            if (!exists && missingTypes.length > 0) {
                competitiveGaps.push({
                    id: 'aeo_schema_richness',
                    name: 'Structured JSON-LD Schema Gap',
                    category: 'aeo',
                    tier: missingTypes.length >= 2 ? 'CRITICAL DEFICIT' : 'MODERATE GAP',
                    tierWeight: missingTypes.length >= 2 ? 3 : 2,
                    deficit: (rivalSchemas.length - mySchemas.length) * 10,
                    potentialGain: 20,
                    yourValue: `${mySchemas.length} schema(s) (${mySchemas.join(', ') || 'None'})`,
                    rivalValue: `${rivalSchemas.length} schema(s) (${rivalSchemas.join(', ')})`,
                    whyItMatters: `${rivalDomain} uses rich structured data (${missingTypes.join(', ')}) enabling Google rich snippets and LLM entity graph integration.`,
                    actionPlan: `Inject JSON-LD schemas for ${missingTypes.join(', ')} into your document head to claim SERP snippets.`,
                    fixType: 'schema',
                });
            }
        }

        // 3. Sitemap.xml check
        if (!myData.hasSitemap && rivalData.hasSitemap) {
            competitiveGaps.push({
                id: 'tech_sitemap_gap',
                name: 'XML Sitemap Availability',
                category: 'technical-seo',
                tier: 'MODERATE GAP',
                tierWeight: 2,
                deficit: 15,
                potentialGain: 15,
                yourValue: 'Missing /sitemap.xml',
                rivalValue: `Present on ${rivalDomain} (${rivalData.sitemapUrlCount || 'Yes'})`,
                whyItMatters: `${rivalDomain} feeds all subpages directly to search engines via XML sitemap, ensuring complete indexation.`,
                actionPlan: `Generate a dynamic /sitemap.xml file listing all canonical URLs and submit to Google Search Console.`,
                fixType: 'sitemap',
            });
        }

        // 4. AI Crawlers Access check
        const myBotAccess = myData.botAccess || {};
        const rivalBotAccess = rivalData.botAccess || {};
        const blockedOnMySite = Object.entries(myBotAccess)
            .filter(([_, status]) => status === 'Blocked')
            .map(([bot]) => bot);
        const allowedOnRival = Object.entries(rivalBotAccess)
            .filter(([_, status]) => status === 'Allowed')
            .map(([bot]) => bot);
        const crawlerGaps = blockedOnMySite.filter((bot) => allowedOnRival.includes(bot));

        if (crawlerGaps.length > 0) {
            competitiveGaps.push({
                id: 'geo_ai_crawlers_gap',
                name: 'AI Crawler Accessibility',
                category: 'geo',
                tier: crawlerGaps.length >= 2 ? 'CRITICAL DEFICIT' : 'MODERATE GAP',
                tierWeight: crawlerGaps.length >= 2 ? 3 : 2,
                deficit: crawlerGaps.length * 10,
                potentialGain: 25,
                yourValue: `Blocking: ${crawlerGaps.join(', ')}`,
                rivalValue: `Allowed on ${rivalDomain}`,
                whyItMatters: `Your robots.txt blocks AI bots (${crawlerGaps.join(', ')}) while ${rivalDomain} welcomes them, making the competitor the default AI citation choice.`,
                actionPlan: `Update robots.txt with 'User-agent: ${crawlerGaps[0]}' and 'Allow: /' to permit AI indexing.`,
                fixType: 'robots',
            });
        }

        // Sort gaps by tier weight descending (Critical -> Moderate -> Quick Win), then by deficit/gain descending
        competitiveGaps.sort((a, b) => {
            if (b.tierWeight !== a.tierWeight) return b.tierWeight - a.tierWeight;
            return (b.deficit || b.potentialGain) - (a.deficit || a.potentialGain);
        });

        return NextResponse.json({
            myUrl,
            rivalUrl,
            myDomain,
            rivalDomain,
            myData,
            rivalData,
            totals: {
                mine: myTotal,
                theirs: rivalTotal,
                spread,
                winner,
                mySharePct,
                rivalSharePct,
            },
            pillarComparison,
            competitiveGaps,
            checkComparisons,
        });
    } catch (error) {
        console.error('Competitor Duel Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to execute Competitor Duel' },
            { status: 500 }
        );
    }
}

function getActionPlan(checkId, myDomain, rivalDomain) {
    switch (checkId) {
        case 'seo_title_optimization':
            return `Craft a keyword-rich <title> tag between 30 and 65 characters featuring your brand name and core offering.`;
        case 'seo_meta_description':
            return `Write a compelling 100–165 character meta description including a clear value proposition and call to action.`;
        case 'seo_heading_hierarchy':
            return `Ensure exactly one <h1> heading summarizing the page topic, followed by logical <h2> and <h3> subheadings.`;
        case 'seo_image_alt':
            return `Add descriptive, keyword-aligned alt attributes to all <img> elements on the page.`;
        case 'seo_content_readability':
            return `Expand topical content to 600+ comprehensive words answering user search intent in depth.`;
        case 'tech_https_status':
            return `Configure HTTPS with an SSL/TLS certificate and force 301 redirects from HTTP to HTTPS.`;
        case 'tech_canonical_tag':
            return `Add <link rel="canonical" href="https://${myDomain}/" /> in the <head> to prevent duplicate content penalties.`;
        case 'tech_root_directives':
            return `Publish clean /robots.txt and /sitemap.xml files at the domain root with standard crawler directives.`;
        case 'tech_viewport_social':
            return `Include <meta name="viewport" content="width=device-width, initial-scale=1"> and OpenGraph (og:title, og:image) tags.`;
        case 'tech_internal_crawlability':
            return `Add relevant internal links between related service and pillar pages to distribute search authority.`;
        case 'aeo_schema_total':
            return `Implement valid JSON-LD structured data combining Organization and FAQPage schemas tailored to your business.`;
        case 'aeo_question_headings':
            return `Convert 3–5 headings into natural question queries (e.g. 'What is...', 'How does...') targeted for Featured Snippets.`;
        case 'aeo_direct_answers':
            return `Add 40–60 word answer-first paragraphs directly beneath question headings for immediate quote extraction.`;
        case 'aeo_lists_tables':
            return `Add structured comparison bullet points (<ul>) or tables to make factual data easily parsable by AI models.`;
        case 'aeo_ai_clarity':
            return `Refactor marketing jargon into clear, authoritative, factual explanations with high clarity.`;
        case 'geo_llms_txt':
            return `Deploy an official /llms.txt markdown manifest at https://${myDomain}/llms.txt.`;
        case 'geo_ai_crawlers':
            return `Update robots.txt to explicitly allow GPTBot, ClaudeBot, and PerplexityBot.`;
        case 'geo_ssr_word_count':
            return `Ensure primary content is rendered server-side so AI search scrapers can read it without running heavy JavaScript.`;
        case 'geo_brand_consistency':
            return `Align your brand entity name identically across Title, H1, schema Organization.name, and footer copyright.`;
        case 'geo_ai_citability':
            return `Add statistics, proprietary metrics, and authoritative citations that LLMs love to quote.`;
        default:
            return `Address this signal by applying the standard optimization patch in the Auto Tech Fixer.`;
    }
}

function getFixType(checkId) {
    if (checkId.includes('llms')) return 'llms';
    if (checkId.includes('schema')) return 'schema';
    if (checkId.includes('crawlers') || checkId.includes('robots')) return 'robots';
    if (checkId.includes('sitemap')) return 'sitemap';
    return 'fixer';
}
