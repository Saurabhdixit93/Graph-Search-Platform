import { NextRequest, NextResponse } from 'next/server';
import { getUserFromToken } from '@/lib/services/auth';
import { hybridSearch } from '@/lib/services/retrieval';
import { connectToMongoDB, SearchQuery } from '@/lib/db/mongodb';

export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getUserFromToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { query, filters, options } = await request.json();

    if (!query) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const startTime = Date.now();

    const results = await hybridSearch(user.orgId, query, {
      ...options,
      filters,
    });

    const responseTime = Date.now() - startTime;

    await connectToMongoDB();
    await SearchQuery.create({
      orgId: user.orgId,
      userId: user.id,
      query,
      filters,
      results: results.rankedChunks.slice(0, 10).map((chunk) => ({
        documentId: chunk.documentId,
        chunkId: chunk.chunkId,
        score: chunk.score,
        content: chunk.content,
        highlights: [],
      })),
      responseTime,
    });

    return NextResponse.json({
      results: results.rankedChunks,
      graphContext: results.graphNeighborhood,
      responseTime,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Search failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
