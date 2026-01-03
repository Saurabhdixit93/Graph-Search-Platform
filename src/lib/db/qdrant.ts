import { QdrantClient } from '@qdrant/js-client-rest';
import { config } from '@/lib/config';
import type { VectorSearchResult } from '@/types';

let client: QdrantClient | null = null;

export function getQdrantClient(): QdrantClient {
  if (!client) {
    client = new QdrantClient({
      url: config.qdrant.url,
      apiKey: config.qdrant.apiKey,
    });
  }
  return client;
}

export async function initializeVectorCollection(): Promise<void> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  try {
    const collections = await qdrant.getCollections();
    const exists = collections.collections.some((c) => c.name === collectionName);

    if (!exists) {
      await qdrant.createCollection(collectionName, {
        vectors: {
          size: 1536,
          distance: 'Cosine',
        },
        optimizers_config: {
          default_segment_number: 2,
        },
        replication_factor: 1,
      });

      await qdrant.createPayloadIndex(collectionName, {
        field_name: 'orgId',
        field_schema: 'keyword',
      });

      await qdrant.createPayloadIndex(collectionName, {
        field_name: 'documentId',
        field_schema: 'keyword',
      });

      await qdrant.createPayloadIndex(collectionName, {
        field_name: 'entityIds',
        field_schema: 'keyword',
      });
    }
  } catch (error) {
    console.error('Failed to initialize Qdrant collection:', error);
    throw error;
  }
}

export async function upsertVectors(
  vectors: Array<{
    id: string;
    vector: number[];
    payload: {
      orgId: string;
      documentId: string;
      chunkId: string;
      content: string;
      entityIds: string[];
      sourceType: string;
      createdAt: string;
    };
  }>
): Promise<void> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  const points = vectors.map((v) => ({
    id: v.id,
    vector: v.vector,
    payload: v.payload,
  }));

  await qdrant.upsert(collectionName, {
    wait: true,
    points,
  });
}

export async function searchVectors(
  orgId: string,
  queryVector: number[],
  limit: number = 20,
  filters?: {
    documentIds?: string[];
    entityIds?: string[];
    sourceTypes?: string[];
  }
): Promise<VectorSearchResult[]> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  try {
    const collections = await qdrant.getCollections();
    const exists = collections.collections.some((c) => c.name === collectionName);
    if (!exists) {
      console.log('[Qdrant] Collection does not exist, returning empty results');
      return [];
    }
  } catch {
    console.error('[Qdrant] Failed to check collection existence');
    return [];
  }

  const must: Array<{
    key: string;
    match: { value: string } | { any: string[] };
  }> = [
    {
      key: 'orgId',
      match: { value: orgId },
    },
  ];

  if (filters?.documentIds && filters.documentIds.length > 0) {
    must.push({
      key: 'documentId',
      match: { any: filters.documentIds },
    });
  }

  if (filters?.entityIds && filters.entityIds.length > 0) {
    must.push({
      key: 'entityIds',
      match: { any: filters.entityIds },
    });
  }

  if (filters?.sourceTypes && filters.sourceTypes.length > 0) {
    must.push({
      key: 'sourceType',
      match: { any: filters.sourceTypes },
    });
  }

  const results = await qdrant.search(collectionName, {
    vector: queryVector,
    limit,
    filter: {
      must,
    },
    with_payload: true,
  });

  return results.map((result) => ({
    id: String(result.id),
    score: result.score,
    payload: result.payload as VectorSearchResult['payload'],
  }));
}

export async function deleteVectorsByDocument(
  orgId: string,
  documentId: string
): Promise<void> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  await qdrant.delete(collectionName, {
    wait: true,
    filter: {
      must: [
        { key: 'orgId', match: { value: orgId } },
        { key: 'documentId', match: { value: documentId } },
      ],
    },
  });
}

export async function deleteVectorsByOrg(orgId: string): Promise<void> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  await qdrant.delete(collectionName, {
    wait: true,
    filter: {
      must: [{ key: 'orgId', match: { value: orgId } }],
    },
  });
}

export async function getVectorCount(orgId: string): Promise<number> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  const result = await qdrant.count(collectionName, {
    filter: {
      must: [{ key: 'orgId', match: { value: orgId } }],
    },
    exact: true,
  });

  return result.count;
}

export async function getVectorsByIds(ids: string[]): Promise<VectorSearchResult[]> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  const results = await qdrant.retrieve(collectionName, {
    ids,
    with_payload: true,
  });

  return results.map((result) => ({
    id: String(result.id),
    score: 1.0,
    payload: result.payload as VectorSearchResult['payload'],
  }));
}

export async function scrollVectors(
  orgId: string,
  limit: number = 100,
  offset?: string
): Promise<{ vectors: VectorSearchResult[]; nextOffset?: string }> {
  const qdrant = getQdrantClient();
  const collectionName = config.qdrant.collection;

  const results = await qdrant.scroll(collectionName, {
    filter: {
      must: [{ key: 'orgId', match: { value: orgId } }],
    },
    limit,
    offset: offset || undefined,
    with_payload: true,
  });

  return {
    vectors: results.points.map((point) => ({
      id: String(point.id),
      score: 1.0,
      payload: point.payload as VectorSearchResult['payload'],
    })),
    nextOffset: results.next_page_offset ? String(results.next_page_offset) : undefined,
  };
}
