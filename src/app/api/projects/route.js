import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// Helper to sanitize slug
function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w-]+/g, '')
        .replace(/--+/g, '-');
}

// Normalize URL helper
function normalizeProjectUrl(raw) {
    if (!raw) return '';
    let trimmed = raw.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
        trimmed = `https://${trimmed}`;
    }
    try {
        const parsed = new URL(trimmed);
        return {
            url: parsed.href,
            domain: parsed.hostname,
            origin: parsed.origin,
        };
    } catch (_) {
        return {
            url: trimmed,
            domain: trimmed.replace(/^https?:\/\//i, '').split('/')[0],
            origin: trimmed,
        };
    }
}

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const requestedWorkspaceId = searchParams.get('workspaceId');

        // 1. Ensure Default Workspace exists
        let defaultWs = await prisma.workspace.findUnique({
            where: { slug: 'default-workspace' },
        });

        if (!defaultWs) {
            defaultWs = await prisma.workspace.create({
                data: {
                    id: 'default-workspace',
                    name: 'Default Workspace',
                    slug: 'default-workspace',
                },
            });
        }

        // 2. Fetch all workspaces
        const workspaces = await prisma.workspace.findMany({
            orderBy: { createdAt: 'asc' },
            include: {
                _count: {
                    select: { projects: true },
                },
            },
        });

        // 3. Determine active workspace
        let activeWorkspace = workspaces.find((w) => w.id === requestedWorkspaceId);
        if (!activeWorkspace) {
            activeWorkspace = workspaces.find((w) => w.id === 'default-workspace') || workspaces[0];
        }

        // 4. Fetch projects for active workspace
        const rawProjects = await prisma.project.findMany({
            where: {
                workspaceId: activeWorkspace.id,
            },
            orderBy: { updatedAt: 'desc' },
            include: {
                audits: {
                    orderBy: { createdAt: 'desc' },
                },
                geoChecks: {
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        // Format projects with latest audit data, score breakdown, blockers, crawlTrace, and score trends
        const projects = rawProjects.map((p) => {
            const latestAudit = p.audits[0] || null;
            const issuesData = latestAudit?.issues;

            let extractedBreakdown = latestAudit?.scoreBreakdown || null;
            let extractedBlockers = latestAudit?.blockers || null;
            let extractedCrawlTrace = latestAudit?.crawlTrace || null;
            let extractedAnalystQueue = latestAudit?.analystQueue || null;
            let extractedGeoCitation = latestAudit?.geoCitationCheck || null;

            if (issuesData && typeof issuesData === 'object' && !Array.isArray(issuesData)) {
                extractedBreakdown = extractedBreakdown || issuesData.scoreBreakdown || null;
                extractedBlockers = extractedBlockers || issuesData.blockers || null;
                extractedCrawlTrace = extractedCrawlTrace || issuesData.crawlTrace || null;
                extractedAnalystQueue = extractedAnalystQueue || issuesData.analystQueue || null;
                extractedGeoCitation = extractedGeoCitation || issuesData.geoCitationCheck || null;
            }

            const seo = latestAudit?.seoScore ?? 0;
            const tech = latestAudit?.technicalSeoScore ?? 0;
            const aeo = latestAudit?.aeoScore ?? 0;
            const geo = latestAudit?.geoScore ?? 0;
            const overallScore = Math.round(seo * 0.25 + tech * 0.25 + aeo * 0.25 + geo * 0.25);

            return {
                id: p.id,
                workspaceId: p.workspaceId,
                name: p.name || p.brandName || p.domain || 'Untitled Project',
                url: p.url || (p.domain ? (p.domain.startsWith('http') ? p.domain : `https://${p.domain}`) : ''),
                domain: p.domain || (p.url ? new URL(p.url).hostname : ''),
                brandName: p.brandName || p.name || '',
                githubRepo: p.githubRepo || '',
                createdAt: p.createdAt,
                updatedAt: p.updatedAt,
                totalAudits: p.audits.length,
                totalGeoChecks: p.geoChecks.length,
                latestAudit: latestAudit
                    ? {
                          ...latestAudit,
                          overallScore,
                          scores: {
                              seo,
                              tech,
                              aeo,
                              geo,
                              overall: overallScore,
                          },
                          scoreBreakdown: extractedBreakdown || [],
                          blockers: extractedBlockers || [],
                          crawlTrace: extractedCrawlTrace || [],
                          analystQueue: extractedAnalystQueue || [],
                          geoCitationCheck: extractedGeoCitation || null,
                      }
                    : null,
                historicalScores: p.audits.map((a) => ({
                    id: a.id,
                    createdAt: a.createdAt,
                    seoScore: a.seoScore,
                    technicalSeoScore: a.technicalSeoScore ?? 0,
                    aeoScore: a.aeoScore,
                    geoScore: a.geoScore,
                    overallScore: Math.round(
                        a.seoScore * 0.25 +
                            (a.technicalSeoScore ?? 0) * 0.25 +
                            a.aeoScore * 0.25 +
                            a.geoScore * 0.25
                    ),
                })),
                geoChecks: p.geoChecks,
            };
        });

        return NextResponse.json({
            workspaces,
            activeWorkspace,
            projects,
        });
    } catch (error) {
        console.error('Projects API GET error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch projects and workspaces.' },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    try {
        const body = await request.json();
        const { action, type, workspaceId, name, url, brandName, githubRepo } = body;

        // 1. Create Workspace action
        if (action === 'create-workspace' || type === 'workspace') {
            if (!name || !name.trim()) {
                return NextResponse.json({ error: 'Workspace name is required.' }, { status: 400 });
            }
            const cleanName = name.trim();
            const baseSlug = slugify(cleanName) || 'workspace';
            let slug = baseSlug;
            let counter = 1;

            while (await prisma.workspace.findUnique({ where: { slug } })) {
                slug = `${baseSlug}-${counter}`;
                counter++;
            }

            const workspace = await prisma.workspace.create({
                data: {
                    name: cleanName,
                    slug,
                },
            });

            return NextResponse.json({
                success: true,
                workspace,
                message: `Workspace "${cleanName}" created successfully.`,
            });
        }

        // 2. Upsert Project action
        if (!url || !url.trim()) {
            return NextResponse.json({ error: 'Project URL is required.' }, { status: 400 });
        }

        const norm = normalizeProjectUrl(url);
        const targetUrl = norm.url;
        const targetDomain = norm.domain;

        // Resolve workspace
        let targetWsId = workspaceId;
        if (!targetWsId) {
            const defaultWs = await prisma.workspace.findUnique({
                where: { slug: 'default-workspace' },
            });
            targetWsId = defaultWs ? defaultWs.id : 'default-workspace';
        }

        // Verify workspace exists or create default
        let wsExists = await prisma.workspace.findUnique({
            where: { id: targetWsId },
        });
        if (!wsExists) {
            wsExists = await prisma.workspace.upsert({
                where: { slug: 'default-workspace' },
                update: {},
                create: {
                    id: 'default-workspace',
                    name: 'Default Workspace',
                    slug: 'default-workspace',
                },
            });
            targetWsId = wsExists.id;
        }

        const finalBrand = (brandName || '').trim() || (name || '').trim() || targetDomain.replace(/^www\./i, '');
        const finalName = (name || '').trim() || finalBrand;

        // Upsert project so re-adding or updating the same URL updates the project without duplicates
        const project = await prisma.project.upsert({
            where: {
                workspaceId_url: {
                    workspaceId: targetWsId,
                    url: targetUrl,
                },
            },
            update: {
                name: finalName,
                brandName: finalBrand,
                domain: targetDomain,
                githubRepo: githubRepo ? githubRepo.trim() : undefined,
                updatedAt: new Date(),
            },
            create: {
                workspaceId: targetWsId,
                url: targetUrl,
                domain: targetDomain,
                name: finalName,
                brandName: finalBrand,
                githubRepo: githubRepo ? githubRepo.trim() : null,
            },
            include: {
                audits: {
                    orderBy: { createdAt: 'desc' },
                },
                geoChecks: {
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        return NextResponse.json({
            success: true,
            project,
            message: `Project "${project.name}" registered successfully.`,
        });
    } catch (error) {
        console.error('Projects API POST error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to save project or workspace.' },
            { status: 500 }
        );
    }
}

export async function DELETE(request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const type = searchParams.get('type') || 'project'; // 'project' | 'workspace'

        if (!id) {
            return NextResponse.json({ error: 'ID is required for deletion.' }, { status: 400 });
        }

        if (type === 'workspace') {
            if (id === 'default-workspace') {
                return NextResponse.json({ error: 'Cannot delete the Default Workspace.' }, { status: 400 });
            }
            await prisma.workspace.delete({ where: { id } });
            return NextResponse.json({ success: true, message: 'Workspace deleted.' });
        } else {
            await prisma.project.delete({ where: { id } });
            return NextResponse.json({ success: true, message: 'Project deleted.' });
        }
    } catch (error) {
        console.error('Projects API DELETE error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to delete record.' },
            { status: 500 }
        );
    }
}
