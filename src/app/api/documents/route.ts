import { NextRequest, NextResponse } from 'next/server';
import { getUserFromToken } from '@/lib/services/auth';
import { connectToMongoDB, Document } from '@/lib/db/mongodb';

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
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status');
    const sourceType = searchParams.get('sourceType');
    const search = searchParams.get('search');

    await connectToMongoDB();

    const query: Record<string, unknown> = { orgId: user.orgId };
    
    if (status) query.status = status;
    if (sourceType) query.sourceType = sourceType;
    if (search) {
      query.$text = { $search: search };
    }

    const [documents, total] = await Promise.all([
      Document.find(query)
        .select('title sourceType status metadata.wordCount createdAt processedAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Document.countDocuments(query),
    ]);

    return NextResponse.json({
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get documents';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
