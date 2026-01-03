import { NextRequest, NextResponse } from 'next/server';
import { getUserFromToken } from '@/lib/services/auth';
import { getGraphNeighborhood, searchEntities, getEntityStats } from '@/lib/db/neo4j';
import type { EntityType } from '@/types';

export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getUserFromToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    const entityId = searchParams.get('entityId');
    const search = searchParams.get('search');
    const types = searchParams.get('types')?.split(',') as EntityType[] | undefined;
    const depth = parseInt(searchParams.get('depth') || '2');

    if (entityId) {
      const neighborhood = await getGraphNeighborhood(user.orgId, entityId, depth);
      return NextResponse.json({ neighborhood });
    }

    if (search) {
      const entities = await searchEntities(user.orgId, search, types, 50);
      return NextResponse.json({ entities });
    }

    const stats = await getEntityStats(user.orgId);
    return NextResponse.json({ stats });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Graph query failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
