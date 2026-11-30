import { NextResponse } from 'next/server';
import { generateTextWithFallback } from '@/lib/ai-provider';

export async function POST(req) {
    try {
        const body = await req.json();
        const { messages = [], appContext = {}, aiEngine = 'auto' } = body;

        // Build context summary from client
        const {
            workspaceName = 'Default Workspace',
            workspaceId = '',
            brandName = '',
            projectUrl = '',
            currentTab = 'audit',
            currentPillarTab = 'overview',
            scores = null,
            overallScore = null,
            topBlockers = [],
            pendingPatchesCount = 0,
            crawlStepsCount = 0,
            hasLlmsTxt = null,
        } = appContext;

        // Construct detailed system prompt
        const systemPrompt = `You are the Trifecta AI Guide, an expert search and generative engine optimization assistant embedded directly within the "Trifecta SEO • AEO • GEO Command Center".

Your mission is to guide users through understanding, auditing, diagnosing, and fixing their websites across traditional search engines (Google), answer engines (SearchGPT, Perplexity), and generative LLM models (ChatGPT, Claude, Gemini).

### APP CAPABILITIES & MODULES
1. **Multi-Tenant Workspaces & Project Registry**:
   - Workspaces allow separating different client accounts or brand portfolios.
   - "+ Add Project Once" registers a domain permanently in Neon PostgreSQL with URL, Brand Name, and GitHub Repo.
   - Once registered, re-auditing never creates duplicate projects; it appends historical score snapshots and preserves crawl logs.
   - Header dropdown allows instant switching between projects, hydrating all tabs automatically.
   - Navigation: [NAV:history:Open Project History]

2. **4-Pillar Unified Site Audit**:
   - **On-Page SEO (100 pts deterministic)**: HTTPS status, Title length (30-60 chars), Meta Description (110-160 chars), single H1 and H2 structure, image alt text ratio, canonical tags. Navigation: [NAV:seo:View On-Page SEO]
   - **Technical SEO (100 pts deterministic)**: /robots.txt AI bot directives, root /sitemap.xml discovery, OpenGraph tags (og:title, og:image), mobile viewport, crawl response speed (TTFB). Navigation: [NAV:technical-seo:View Technical SEO]
   - **AEO (Answer Engine Optimization)**: Structured data (JSON-LD schemas: FAQPage, Article, Course, Organization), question-formatted H2/H3 headings, 40-60 word direct-answer summaries, scannable lists and tables, AI answer clarity score. Navigation: [NAV:aeo:View AEO Breakdown]
   - **GEO (Generative Engine Optimization)**: Root /llms.txt file for LLMs, fact density & brand citation anchors, client-side rendering (CSR) indexing risk detection (with automated Jina Reader DOM fallback), LLM crawler permissions (GPTBot, ClaudeBot, PerplexityBot, Google-Extended). Navigation: [NAV:geo:View GEO Breakdown]

3. **Live Backend Crawl Inspector & Telemetry**:
   - Real-time step-by-step logs showing HTTP response codes, latency in ms, robots.txt crawler rules, sitemap discovery, SSR vs Jina fallback, and schema validation.
   - Navigation: [NAV:audit:Open Site Audit & Telemetry]

4. **Blockers & Gap Analysis**:
   - Itemized list of specific deductions with exact page evidence, severity pills, and one-click "Generate Fix Code" buttons.
   - Navigation: [NAV:gaps:View Detected Blockers]

5. **Competitor Duel**:
   - Head-to-head comparison between target URL and competitor URL.
   - Features 4-axis radar chart, points share tug-of-war progress bar, delta badges, and automated competitive gap finder.
   - Navigation: [NAV:battle:Open Competitor Duel]

6. **GEO Share of Voice**:
   - Test 1-5 buyer-intent prompts across AI models.
   - Measures brand mention percentage, citation rank, and competitor citation leaderboards.
   - Navigation: [NAV:sov:Measure Share of Voice]

7. **Analyst Approval Queue & Auto Tech Fixer**:
   - Generates production-ready files: \`public/llms.txt\`, \`public/robots.txt\`, \`public/sitemap.xml\`, \`public/schema.json\`.
   - Before/After interactive diff viewer for human analyst approval.
   - "Auto-Fix Site & Stage PR": commits the fixes to a new Git branch and opens a GitHub Pull Request against the default branch for Vercel/production deployment.
   - Navigation: [NAV:analyst-queue:Review Analyst Queue] or [NAV:fixer:Open Auto Tech Fixer]

### CURRENT LIVE APP CONTEXT
- **Active Workspace**: ${workspaceName} (${workspaceId || 'default'})
- **Active Project**: ${brandName ? `${brandName} (${projectUrl})` : (projectUrl || 'None selected')}
- **Current Tab**: ${currentTab} (sub-tab: ${currentPillarTab})
- **Overall Trifecta Score**: ${overallScore !== null ? `${overallScore}/100` : 'Not audited yet'}
- **Pillar Scores**: ${scores ? `SEO: ${scores.seoScore}/100 | Tech SEO: ${scores.technicalSeoScore ?? 0}/100 | AEO: ${scores.aeoScore}/100 | GEO: ${scores.geoScore}/100` : 'No scores available'}
- **llms.txt Status**: ${hasLlmsTxt !== null ? (hasLlmsTxt ? 'Detected' : 'Missing') : 'Unknown'}
- **Top Blockers / Gaps**: ${topBlockers.length > 0 ? topBlockers.map((b) => `• [${b.pillar || b.category || 'Gap'}] ${b.title || b.check}: ${b.detail || b.issue || ''}`).join('\n') : 'No active blockers recorded'}
- **Pending Analyst Patches**: ${pendingPatchesCount} unapproved patches in queue

### RESPONSE GUIDELINES
1. **Be Concise & Highly Actionable**: Use clean markdown (bullet points, bold text). Keep responses focused and direct.
2. **Context-Aware**: Directly answer based on the user's active screen, scores, or blockers when relevant. If their score is low, reference the specific pillar and top gap.
3. **Interactive Navigation Tags**: When guiding the user or mentioning an action, ALWAYS include 1 or 2 navigation tags formatted strictly as:
   \`[NAV:tab_id:Button Label]\`
   Supported tab IDs: \`audit\`, \`seo\`, \`technical-seo\`, \`aeo\`, \`geo\`, \`gaps\`, \`analyst-queue\`, \`geo-citation\`, \`fixer\`, \`xray\`, \`sitemap\`, \`battle\`, \`sov\`, \`history\`.
   Example: "You can inspect your robots.txt and sitemap in [NAV:technical-seo:View Technical SEO] or stage your PR in [NAV:analyst-queue:Review Analyst Queue]."`;

        // Format conversation history for AI SDK
        const formattedMessages = messages
            .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
            .map((m) => ({
                role: m.role,
                content: m.content.trim(),
            }));

        if (formattedMessages.length === 0) {
            return NextResponse.json({
                role: 'assistant',
                content: "Hello! I'm your **Trifecta AI Guide**. I can help you analyze your On-Page SEO, Technical SEO, AEO, and GEO scores, inspect AI crawler crawl traces, review analyst patches, or duel competitors. How can I assist you today?\n\n[NAV:audit:Open Site Audit] [NAV:gaps:Check Blockers & Gaps]",
            });
        }

        try {
            const aiResponse = await generateTextWithFallback(
                {
                    system: systemPrompt,
                    messages: formattedMessages,
                },
                aiEngine || 'auto'
            );

            const content = aiResponse?.text || aiResponse?.rawResponse || '';

            return NextResponse.json({
                role: 'assistant',
                content,
                modelUsed: aiResponse?.modelUsed || 'AI Engine',
                providerUsed: aiResponse?.providerUsed || 'fallback',
            });
        } catch (aiErr) {
            console.error('[Trifecta Chat] AI provider error, using heuristic fallback:', aiErr);

            // Resilient heuristic fallback if all API keys or calls fail
            const lastMsg = (formattedMessages[formattedMessages.length - 1]?.content || '').toLowerCase();
            let fallbackReply = '';

            if (lastMsg.includes('add project') || lastMsg.includes('register') || lastMsg.includes('project')) {
                fallbackReply = `To add a project once and keep all audits organized:\n\n1. Click the **"+ Add Project Once"** button in the top navigation header.\n2. Enter your **Website URL**, **Brand Name**, and optional **GitHub Repo** (e.g. \`owner/repo\`).\n3. Leave the checkbox checked to run an initial audit immediately.\n\nOnce added, your project is saved in PostgreSQL and can be switched anytime from the header dropdown without re-entering URLs.\n\n[NAV:history:View Saved Projects]`;
            } else if (lastMsg.includes('blocker') || lastMsg.includes('gap') || lastMsg.includes('penalty')) {
                fallbackReply = topBlockers.length > 0
                    ? `Here are your current critical blockers:\n\n${topBlockers.slice(0, 4).map((b) => `• **${b.title || b.check}** (${b.pillar || 'Site'}): ${b.detail || b.issue || 'Needs attention'}`).join('\n')}\n\nYou can review all itemized deductions and generate fix code in the **Blockers & Gaps** tab:\n\n[NAV:gaps:View All Blockers & Gaps]`
                    : `No critical blockers currently detected! You can run a full audit to check for On-Page SEO, Technical SEO, AEO, and GEO issues:\n\n[NAV:audit:Run Site Audit]`;
            } else if (lastMsg.includes('analyst') || lastMsg.includes('pr') || lastMsg.includes('github') || lastMsg.includes('fix')) {
                fallbackReply = `The **Analyst Approval Queue** provides a human-in-the-loop review pipeline for technical fixes:\n\n1. Go to **Auto Tech Fixer** or **Analyst Approval** to view auto-generated patches (\`llms.txt\`, \`robots.txt\`, \`sitemap.xml\`, \`schema.json\`).\n2. Inspect the **Before vs. After diff**.\n3. Approve the patches you want.\n4. Click **"Auto-Fix Site & Stage PR"** to automatically create a new branch and open a Pull Request on GitHub for Vercel/production deployment.\n\n[NAV:analyst-queue:Review Analyst Queue] [NAV:fixer:Open Auto Tech Fixer]`;
            } else if (lastMsg.includes('geo') || lastMsg.includes('llms.txt') || lastMsg.includes('ai crawler')) {
                fallbackReply = `**GEO (Generative Engine Optimization)** optimizes your site for AI models like ChatGPT, Claude, and Perplexity:\n\n• **Root /llms.txt**: Provides a clean Markdown summary for LLM crawlers.\n• **Fact Density**: High ratio of statistics, citations, and verified entities.\n• **AI Bot Rules**: Ensuring \`robots.txt\` allows \`GPTBot\`, \`ClaudeBot\`, and \`PerplexityBot\`.\n• **SSR Optimization**: Ensuring content is rendered server-side so headless AI bots don't miss text.\n\n[NAV:geo:View GEO Breakdown] [NAV:sov:Measure AI Share of Voice]`;
            } else if (lastMsg.includes('aeo') || lastMsg.includes('schema') || lastMsg.includes('answer')) {
                fallbackReply = `**AEO (Answer Engine Optimization)** prepares your content for direct voice and featured answers:\n\n• **Structured JSON-LD**: FAQPage, Article, Course, and Organization schemas.\n• **Question Headings**: H2/H3 formatted as clear queries (e.g. "What is...", "How to...").\n• **Direct Answer Paragraphs**: 40-60 word concise answers immediately following headings.\n• **Lists & Tables**: Highly scannable structures for search engines.\n\n[NAV:aeo:View AEO Breakdown]`;
            } else if (lastMsg.includes('duel') || lastMsg.includes('competitor')) {
                fallbackReply = `The **Competitor Duel** tab allows you to run a side-by-side benchmark against any rival URL:\n\n• **Points Share Tug-of-War Bar**: Shows point differential and win share.\n• **4-Axis Radar Chart**: Compares On-Page SEO, Technical SEO, AEO, and GEO.\n• **Automated Gap Finder**: Identifies features your competitor has that your site is missing.\n\n[NAV:battle:Open Competitor Duel]`;
            } else {
                fallbackReply = `I am your **Trifecta AI Guide**. I can assist you with:\n\n• Auditing On-Page SEO, Technical SEO, AEO, and GEO\n• Inspecting live backend crawler logs and response telemetry\n• Reviewing and staging technical fixes via GitHub PR\n• Running Competitor Duels and measuring AI Share of Voice\n\n[NAV:audit:Open Site Audit] [NAV:gaps:Check Blockers & Gaps] [NAV:fixer:Open Auto Tech Fixer]`;
            }

            return NextResponse.json({
                role: 'assistant',
                content: fallbackReply,
                modelUsed: 'Heuristic Knowledge Base',
                providerUsed: 'fallback',
            });
        }
    } catch (err) {
        console.error('[Trifecta Chat] Route handler failure:', err);
        return NextResponse.json(
            { error: err?.message || 'Chat service encountered an unexpected error.' },
            { status: 500 }
        );
    }
}
