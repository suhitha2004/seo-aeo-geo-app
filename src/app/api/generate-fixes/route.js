import { NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { generateObjectWithFallback } from '@/lib/ai-provider';
import { z } from 'zod';

const BROWSER_HEADERS = {
    'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
};

const fixSchema = z.object({
    llmsTxt: z
        .string()
        .describe(
            'A complete, valid llms.txt file formatted in clean Markdown following the llmstxt.org specification (# Brand Name, > Summary, ## Core Services/Pages with links and descriptions).'
        ),
    jsonLdSchema: z
        .string()
        .describe(
            'Valid JSON-LD structured data (without <script> wrapper tags) combining Organization and FAQPage schema tailored to the website content.'
        ),
    suggestedFaqHeadings: z
        .array(z.string())
        .describe('3 to 5 question-based H2/H3 headings the site should add for AEO Featured Snippets.'),
    citabilitySnippets: z
        .array(
            z.object({
                questionHeading: z.string().describe('Target H2 question heading.'),
                answerFirstParagraph: z
                    .string()
                    .describe(
                        'A standalone 45-60 word answer-first summary paragraph written in clear, factual third-person prose optimized for direct LLM citation and Featured Snippets.'
                    ),
            })
        )
        .describe('2 to 3 ready-to-publish Answer-First content blocks tailored to the brand.'),
});

export async function POST(request) {
    try {
        const { url, brandName, aiProvider, pillar } = await request.json();
        if (!url) {
            return NextResponse.json({ error: 'URL is required' }, { status: 400 });
        }

        const parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
        const pageRes = await fetch(parsedUrl.href, {
            headers: BROWSER_HEADERS,
        });

        if (!pageRes.ok) {
            return NextResponse.json({ error: `Could not fetch ${parsedUrl.href}` }, { status: 422 });
        }

        const html = await pageRes.text();
        const $ = cheerio.load(html);

        // Extract clean page context for Gemini
        const title = $('title').text().trim();
        const description = $('meta[name="description"]').attr('content')?.trim() || '';
        const headings = $('h1, h2, h3')
            .map((_, el) => $(el).text().trim())
            .get()
            .slice(0, 15)
            .join(' | ');
        const links = $('a[href]')
            .map((_, el) => `${$(el).text().trim()} (${$(el).attr('href')})`)
            .get()
            .filter((txt) => txt.length > 5 && txt.length < 80)
            .slice(0, 15)
            .join(', ');
        const bodySnippet = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 2500);

        let pillarEmphasis = '';
        if (pillar === 'seo') {
            pillarEmphasis = 'Focus heavily on On-Page SEO: content structure, search-intent FAQ headings, and keyword-rich descriptive snippets.';
        } else if (pillar === 'technical-seo') {
            pillarEmphasis = 'Focus heavily on Technical SEO: robust structured JSON-LD schemas with complete Organization and breadcrumb data, and comprehensive sitemap/llms endpoints.';
        } else if (pillar === 'aeo') {
            pillarEmphasis = 'Focus heavily on Answer Engine Optimization (AEO): high-intent conversational question headings and concise 40-60 word direct-answer summaries engineered for LLM Featured Snippets.';
        } else if (pillar === 'geo') {
            pillarEmphasis = 'Focus heavily on Generative Engine Optimization (GEO): an authoritative, markdown-compliant /llms.txt manifest and high-density factual citability blocks for Perplexity, ChatGPT, and Claude.';
        }

        const promptText = `You are an expert SEO, Technical SEO, AEO, and GEO search engineer.
Analyze this website and generate ready-to-deploy optimization assets:

URL: ${parsedUrl.href}
Brand Name: ${brandName || title}
Title: ${title}
Meta Description: ${description}
Key Headings: ${headings}
Navigation/Internal Links: ${links}
Page Content Excerpt: ${bodySnippet}
${pillarEmphasis ? `\nTarget Discipline Focus: ${pillarEmphasis}\n` : ''}
Generate:
1. A clean, accurate /llms.txt file following the official Markdown format (# Title, > Blockquote summary, ## Sections with bulleted links and concise descriptions).
2. A valid JSON-LD schema object (with "@context": "https://schema.org") including Organization and relevant FAQPage questions/answers derived from the site's actual services.
3. 4 question-based H2 headings to improve Answer Engine visibility.
4. 3 "Answer-First" citability blocks (a question heading paired with a 45-60 word standalone, factual third-person paragraph that directly answers the query without marketing fluff so LLMs and Featured Snippets quote it verbatim).`;

        const { object: generatedObject, modelUsed, providerUsed } = await generateObjectWithFallback(
            {
                schema: fixSchema,
                prompt: promptText,
            },
            aiProvider || 'auto'
        );

        return NextResponse.json({
            fixes: generatedObject,
            modelUsed,
            providerUsed,
            pillar: pillar || 'overview',
        });
    } catch (error) {
        console.error('Fix Generator Error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to generate AI fixes' },
            { status: 500 }
        );
    }
}