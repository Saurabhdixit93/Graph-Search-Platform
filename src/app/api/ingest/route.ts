import { NextRequest, NextResponse } from 'next/server';
import { getUserFromToken, canUploadDocument } from '@/lib/services/auth';
import { createIngestionJob, processIngestionJob } from '@/lib/services/ingestion';
import type { SourceType } from '@/types';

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

    if (!canUploadDocument(user.role)) {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const sourceType = formData.get('sourceType') as SourceType;
    const sourceUrl = formData.get('sourceUrl') as string | null;

    if (!file && !sourceUrl) {
      return NextResponse.json(
        { error: 'Either file or sourceUrl is required' },
        { status: 400 }
      );
    }

    let data: Buffer | string;
    let filename: string | undefined;

    if (file) {
      const arrayBuffer = await file.arrayBuffer();
      data = Buffer.from(arrayBuffer);
      filename = file.name;
    } else {
      data = sourceUrl!;
    }

    const jobId = await createIngestionJob({
      orgId: user.orgId,
      data,
      sourceType: sourceType || detectSourceType(filename || sourceUrl || ''),
      filename,
      sourceUrl: sourceUrl || undefined,
    });

    processIngestionJob(jobId).catch(console.error);

    return NextResponse.json({
      jobId,
      message: 'Ingestion job created',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ingestion failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function detectSourceType(input: string): SourceType {
  const lower = input.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.txt')) return 'txt';
  if (lower.includes('slack')) return 'slack_thread';
  if (lower.includes('github.com') && lower.includes('/pull/')) return 'github_pr';
  return 'txt';
}
