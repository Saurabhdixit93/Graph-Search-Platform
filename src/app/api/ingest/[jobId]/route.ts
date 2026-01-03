import { NextRequest, NextResponse } from 'next/server';
import { getUserFromToken } from '@/lib/services/auth';
import { getJobStatus } from '@/lib/services/ingestion';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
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

    const { jobId } = await params;
    const status = await getJobStatus(jobId);

    return NextResponse.json(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get job status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
