import { generateEmbedding, streamChatCompletion } from '@/lib/ai/openai';
import { searchVectors } from '@/lib/db/qdrant';
import { getGraphNeighborhood, searchEntities, getDecisionTrail } from '@/lib/db/neo4j';
import { connectToMongoDB, Document } from '@/lib/db/mongodb';
import { config } from '@/lib/config';
import type { 
  VectorSearchResult, 
  GraphNeighborhood, 
  RankedChunk, 
  Citation, 
  AnswerResponse,
  SearchFilters,
  ExtractedEntity,
} from '@/types';

export interface HybridSearchOptions {
  vectorTopK?: number;
  graphDepth?: number;
  maxResults?: number;
  filters?: SearchFilters;
}

export async function hybridSearch(
  orgId: string,
  query: string,
  options: HybridSearchOptions = {}
): Promise<{
  vectorResults: VectorSearchResult[];
  graphNeighborhood: GraphNeighborhood | null;
  rankedChunks: RankedChunk[];
}> {
  const vectorTopK = options.vectorTopK || config.search.vectorTopK;
  const graphDepth = options.graphDepth || config.search.graphDepth;
  const maxResults = options.maxResults || config.search.maxResults;

  const queryEmbedding = await generateEmbedding(query);

  let vectorResults: VectorSearchResult[] = [];
  try {
    vectorResults = await searchVectors(
      orgId,
      queryEmbedding,
      vectorTopK,
      {
        sourceTypes: options.filters?.sourceTypes,
      }
    );
  } catch (err) {
    console.error('[Retrieval] Vector search error:', err);
  }

  let graphNeighborhood: GraphNeighborhood | null = null;
  
  try {
    const graphEntities = await searchEntities(orgId, query, options.filters?.entityTypes, 5);
    
    if (graphEntities.length > 0) {
      graphNeighborhood = await getGraphNeighborhood(
        orgId,
        graphEntities[0].id,
        graphDepth
      );
    }
  } catch (err) {
    console.error('[Retrieval] Graph search error:', err);
  }

  const rankedChunks = await rankResults(
    orgId,
    vectorResults,
    graphNeighborhood,
    maxResults
  );

  return {
    vectorResults,
    graphNeighborhood,
    rankedChunks,
  };
}

async function rankResults(
  orgId: string,
  vectorResults: VectorSearchResult[],
  graphNeighborhood: GraphNeighborhood | null,
  maxResults: number
): Promise<RankedChunk[]> {
  await connectToMongoDB();
  
  const documentIds = [...new Set(vectorResults.map((r) => r.payload.documentId))];
  const documents = await Document.find({ 
    _id: { $in: documentIds }, 
    orgId 
  }).lean();
  
  const docMap = new Map(documents.map((d) => [d._id.toString(), d]));
  
  const graphEntityIds = new Set<string>();
  if (graphNeighborhood) {
    graphEntityIds.add(graphNeighborhood.centerNode.id);
    graphNeighborhood.nodes.forEach((n) => graphEntityIds.add(n.id));
  }

  const now = Date.now();
  const oneYear = 365 * 24 * 60 * 60 * 1000;

  const rankedChunks: RankedChunk[] = vectorResults.map((result) => {
    const doc = docMap.get(result.payload.documentId);
    const docDate = doc?.createdAt ? new Date(doc.createdAt).getTime() : now - oneYear;
    const recencyScore = Math.max(0, 1 - (now - docDate) / oneYear);
    
    let graphRelevanceScore = 0;
    const entityIds = result.payload.entityIds || [];
    for (const entityId of entityIds) {
      if (graphEntityIds.has(entityId)) {
        graphRelevanceScore += 0.2;
      }
    }
    graphRelevanceScore = Math.min(1, graphRelevanceScore);

    const combinedScore = 
      result.score * 0.5 + 
      recencyScore * 0.25 + 
      graphRelevanceScore * 0.25;

    const entities: ExtractedEntity[] = doc?.entities?.filter(
      (e: ExtractedEntity) => entityIds.includes(e.id)
    ) || [];

    return {
      documentId: result.payload.documentId,
      chunkId: result.payload.chunkId,
      content: result.payload.content,
      score: combinedScore,
      recencyScore,
      graphRelevanceScore,
      entities,
    };
  });

  rankedChunks.sort((a, b) => b.score - a.score);

  return rankedChunks.slice(0, maxResults);
}

const QA_SYSTEM_PROMPT = `You are a knowledge assistant for an enterprise organization. Your job is to answer questions based on the provided context from internal documents, conversations, and architectural decisions.

When answering:
1. Be specific and cite the source documents
2. Highlight key people involved in decisions
3. Show the chain of reasoning (cause → effect)
4. If there are multiple perspectives or conflicting information, acknowledge this
5. If you're not certain about something, say so

Format your response with:
- A clear, direct answer
- Supporting evidence with document references
- Key people and their roles
- Timeline of events if relevant
- Related topics or decisions to explore

Always cite sources using [Doc: title] format.`;

export async function* generateAnswer(
  orgId: string,
  query: string,
  rankedChunks: RankedChunk[],
  graphNeighborhood: GraphNeighborhood | null
): AsyncGenerator<string> {
  if (rankedChunks.length === 0 && (!graphNeighborhood || graphNeighborhood.nodes.length === 0)) {
    yield "I don't have any relevant information in the knowledge base yet. Please upload some documents first using the Documents tab, and I'll be able to answer questions about them.";
    return;
  }

  await connectToMongoDB();
  
  const documentIds = [...new Set(rankedChunks.map((c) => c.documentId))];
  const documents = await Document.find({ _id: { $in: documentIds } }).lean();
  const docMap = new Map(documents.map((d) => [d._id.toString(), d]));

  let context = 'Relevant Context:\n\n';
  
  for (const chunk of rankedChunks.slice(0, 5)) {
    const doc = docMap.get(chunk.documentId);
    const docTitle = doc?.title || 'Unknown Document';
    context += `[Doc: ${docTitle}]\n${chunk.content}\n\n`;
  }

  if (graphNeighborhood && graphNeighborhood.nodes.length > 0) {
    context += '\nRelated Entities from Knowledge Graph:\n';
    context += `Center: ${graphNeighborhood.centerNode.name} (${graphNeighborhood.centerNode.type})\n`;
    
    for (const node of graphNeighborhood.nodes.slice(0, 10)) {
      context += `- ${node.name} (${node.type})\n`;
    }
  }

  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: QA_SYSTEM_PROMPT },
    { role: 'user', content: `${context}\n\nQuestion: ${query}` },
  ];

  for await (const chunk of streamChatCompletion(messages)) {
    yield chunk;
  }
}

export async function getFullAnswer(
  orgId: string,
  query: string,
  options: HybridSearchOptions = {}
): Promise<AnswerResponse> {
  const { vectorResults, graphNeighborhood, rankedChunks } = await hybridSearch(
    orgId,
    query,
    options
  );

  await connectToMongoDB();
  
  const documentIds = [...new Set(rankedChunks.map((c) => c.documentId))];
  const documents = await Document.find({ _id: { $in: documentIds } }).lean();
  const docMap = new Map(documents.map((d) => [d._id.toString(), d]));

  let fullAnswer = '';
  for await (const chunk of generateAnswer(orgId, query, rankedChunks, graphNeighborhood)) {
    fullAnswer += chunk;
  }

  const citations: Citation[] = rankedChunks.slice(0, 5).map((chunk) => {
    const doc = docMap.get(chunk.documentId);
    return {
      documentId: chunk.documentId,
      documentTitle: doc?.title || 'Unknown',
      chunkId: chunk.chunkId,
      excerpt: chunk.content.substring(0, 200) + '...',
      relevance: chunk.score,
    };
  });

  const allEntities: ExtractedEntity[] = [];
  for (const chunk of rankedChunks) {
    allEntities.push(...chunk.entities);
  }

  const people = allEntities
    .filter((e) => e.type === 'person')
    .map((e) => ({
      name: e.name,
      involvement: 'Referenced in context',
      documentIds: e.mentions.map((m) => m.chunkId),
    }));

  let decisions: { decision: string; reason: string; documentId: string; people: string[]; affectedComponents: string[] }[] = [];
  
  if (graphNeighborhood) {
    const decisionEntities = graphNeighborhood.nodes.filter((n) => n.type === 'decision');
    decisions = decisionEntities.map((d) => ({
      decision: d.name,
      reason: 'Found in knowledge graph',
      documentId: d.documentIds[0] || '',
      people: [],
      affectedComponents: [],
    }));
  }

  return {
    answer: fullAnswer,
    summary: fullAnswer.substring(0, 300) + '...',
    citations,
    entities: allEntities,
    decisions,
    people,
    timeline: [],
    graphContext: graphNeighborhood || {
      centerNode: { id: '', type: 'topic', name: '', properties: {}, documentIds: [], createdAt: new Date(), updatedAt: new Date() },
      nodes: [],
      edges: [],
      depth: 0,
    },
    confidence: rankedChunks.length > 0 ? rankedChunks[0].score : 0,
  };
}
