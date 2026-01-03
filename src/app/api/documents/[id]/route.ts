import { NextRequest, NextResponse } from 'next/server';
import { getUserFromToken, canDeleteDocument } from '@/lib/services/auth';
import { connectToMongoDB, Document } from '@/lib/db/mongodb';
import { deleteVectorsByDocument } from '@/lib/db/qdrant';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getUserFromToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    const { id } = await params;
    await connectToMongoDB();

    const document = await Document.findOne({
      _id: id,
      orgId: user.orgId,
    }).lean();

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json({ document });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get document';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = await getUserFromToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 401 });
    }

    if (!canDeleteDocument(user.role)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const { id } = await params;
    await connectToMongoDB();

    const document = await Document.findOneAndDelete({
      _id: id,
      orgId: user.orgId,
    });

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    await deleteVectorsByDocument(user.orgId, id);

    return NextResponse.json({ message: 'Document deleted' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete document';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
