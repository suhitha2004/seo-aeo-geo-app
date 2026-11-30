import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const workspaceId = searchParams.get('workspaceId');

        const whereClause = {};
        if (workspaceId && workspaceId !== 'all') {
            whereClause.workspaceId = workspaceId;
        }

        const projects = await prisma.project.findMany({
            where: whereClause,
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

        return NextResponse.json({ projects });
    } catch (error) {
        console.error('History fetch error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to load saved history from database.' },
            { status: 500 }
        );
    }
}