import { connectToMongoDB, Document, IngestionJob } from '@/lib/db/mongodb';
import { parseDocument, normalizeText } from './parser';
import { smartChunk } from '@/lib/ai/chunking';
import { extractEntitiesAndRelationships, mergeEntities } from '@/lib/ai/extraction';
import { generateEmbeddings } from '@/lib/ai/openai';
import { upsertVectors } from '@/lib/db/qdrant';
import { bulkCreateEntities, bulkCreateRelationships } from '@/lib/db/neo4j';
import type { SourceType, ExtractedEntity, ExtractedRelationship } from '@/types';
import { v4 as uuidv4 } from 'uuid';

export interface IngestionInput {
  orgId: string;
  data: Buffer | string;
  sourceType: SourceType;
  filename?: string;
  sourceUrl?: string;
  sourceId?: string;
}

export async function createIngestionJob(input: IngestionInput): Promise<string> {
  await connectToMongoDB();

  const parsed = await parseDocument(input.data, input.sourceType, input.filename);
  const normalizedContent = normalizeText(parsed.content);

  const doc = await Document.create({
    orgId: input.orgId,
    title: parsed.title,
    sourceType: input.sourceType,
    sourceUrl: input.sourceUrl,
    sourceId: input.sourceId,
    rawContent: parsed.content,
    processedContent: normalizedContent,
    metadata: parsed.metadata,
    chunks: [],
    entities: [],
    status: 'pending',
  });

  const job = await IngestionJob.create({
    orgId: input.orgId,
    documentId: doc._id,
    sourceType: input.sourceType,
    status: 'pending',
    progress: 0,
    stages: [
      { name: 'parsing', status: 'completed' },
      { name: 'chunking', status: 'pending' },
      { name: 'extraction', status: 'pending' },
      { name: 'embedding', status: 'pending' },
      { name: 'indexing', status: 'pending' },
    ],
  });

  return job._id.toString();
}

export async function processIngestionJob(jobId: string): Promise<void> {
  await connectToMongoDB();

  const job = await IngestionJob.findById(jobId);
  if (!job) throw new Error('Job not found');

  const doc = await Document.findById(job.documentId);
  if (!doc) throw new Error('Document not found');

  try {
    await updateJobStage(jobId, 'chunking', 'running');
    await Document.findByIdAndUpdate(doc._id, { status: 'chunking' });

    const chunks = smartChunk(doc.processedContent);
    await Document.findByIdAndUpdate(doc._id, { chunks });
    
    await updateJobStage(jobId, 'chunking', 'completed');
    await IngestionJob.findByIdAndUpdate(jobId, { progress: 25 });

    await updateJobStage(jobId, 'extraction', 'running');
    await Document.findByIdAndUpdate(doc._id, { status: 'extracting' });

    const allEntities: ExtractedEntity[] = [];
    const allRelationships: ExtractedRelationship[] = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const { entities, relationships } = await extractEntitiesAndRelationships(
        chunk.content,
        doc._id.toString(),
        chunk.id
      );
      allEntities.push(...entities);
      allRelationships.push(...relationships);
      
      const progress = 25 + Math.floor((i / chunks.length) * 25);
      await IngestionJob.findByIdAndUpdate(jobId, { progress });
    }

    const mergedEntities = mergeEntities(allEntities);
    await Document.findByIdAndUpdate(doc._id, { entities: mergedEntities });
    
    await updateJobStage(jobId, 'extraction', 'completed');
    await IngestionJob.findByIdAndUpdate(jobId, { progress: 50 });

    await updateJobStage(jobId, 'embedding', 'running');
    await Document.findByIdAndUpdate(doc._id, { status: 'embedding' });

    const chunkTexts = chunks.map((c) => c.content);
    const embeddings = await generateEmbeddings(chunkTexts);

    const updatedChunks = chunks.map((chunk, i) => ({
      ...chunk,
      vectorId: uuidv4(),
    }));

    await Document.findByIdAndUpdate(doc._id, { chunks: updatedChunks });
    
    await updateJobStage(jobId, 'embedding', 'completed');
    await IngestionJob.findByIdAndUpdate(jobId, { progress: 75 });

    await updateJobStage(jobId, 'indexing', 'running');
    await Document.findByIdAndUpdate(doc._id, { status: 'indexing' });

    const entityIdMap = new Map<string, string>();
    for (const entity of mergedEntities) {
      entityIdMap.set(entity.id, entity.id);
    }

    const vectors = updatedChunks.map((chunk, i) => {
      const chunkEntityIds = mergedEntities
        .filter((e) => e.mentions.some((m) => m.chunkId === chunk.id))
        .map((e) => e.id);

      return {
        id: chunk.vectorId!,
        vector: embeddings[i],
        payload: {
          orgId: doc.orgId.toString(),
          documentId: doc._id.toString(),
          chunkId: chunk.id,
          content: chunk.content,
          entityIds: chunkEntityIds,
          sourceType: doc.sourceType,
          createdAt: new Date().toISOString(),
        },
      };
    });

    await upsertVectors(vectors);

    if (mergedEntities.length > 0) {
      const graphEntities = mergedEntities.map((e) => ({
        id: e.id,
        type: e.type,
        name: e.name,
        properties: { confidence: e.confidence },
        documentIds: [doc._id.toString()],
      }));
      
      await bulkCreateEntities(doc.orgId.toString(), graphEntities);
    }

    if (allRelationships.length > 0) {
      const graphRelationships = allRelationships.map((r) => ({
        id: r.id,
        sourceId: r.sourceEntityId,
        targetId: r.targetEntityId,
        type: r.type,
        properties: { evidence: r.evidence, confidence: r.confidence },
        documentIds: [doc._id.toString()],
        weight: r.confidence,
      }));
      
      await bulkCreateRelationships(doc.orgId.toString(), graphRelationships);
    }

    await updateJobStage(jobId, 'indexing', 'completed');
    
    await Document.findByIdAndUpdate(doc._id, { 
      status: 'completed',
      processedAt: new Date(),
    });
    
    await IngestionJob.findByIdAndUpdate(jobId, { 
      status: 'completed',
      progress: 100,
      completedAt: new Date(),
    });

  } catch (error) {
    console.error('Ingestion job failed:', error);
    
    await Document.findByIdAndUpdate(doc._id, { status: 'failed' });
    await IngestionJob.findByIdAndUpdate(jobId, { 
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    throw error;
  }
}

async function updateJobStage(
  jobId: string, 
  stageName: string, 
  status: 'pending' | 'running' | 'completed' | 'failed'
): Promise<void> {
  const update: Record<string, unknown> = {};
  
  if (status === 'running') {
    update['stages.$[elem].status'] = 'running';
    update['stages.$[elem].startedAt'] = new Date();
  } else if (status === 'completed') {
    update['stages.$[elem].status'] = 'completed';
    update['stages.$[elem].completedAt'] = new Date();
  } else if (status === 'failed') {
    update['stages.$[elem].status'] = 'failed';
    update['stages.$[elem].completedAt'] = new Date();
  }

  await IngestionJob.findByIdAndUpdate(
    jobId,
    { $set: update },
    { arrayFilters: [{ 'elem.name': stageName }] }
  );
}

export async function getJobStatus(jobId: string): Promise<{
  status: string;
  progress: number;
  stages: Array<{ name: string; status: string }>;
  error?: string;
}> {
  await connectToMongoDB();
  
  const job = await IngestionJob.findById(jobId).lean();
  if (!job) throw new Error('Job not found');

  return {
    status: job.status,
    progress: job.progress,
    stages: job.stages.map((s) => ({ name: s.name, status: s.status })),
    error: job.error,
  };
}
