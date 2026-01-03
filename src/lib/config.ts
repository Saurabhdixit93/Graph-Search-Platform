export const config = {
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/knowledge-graph',
  },
  neo4j: {
    uri: process.env.NEO4J_URI || 'bolt://localhost:7687',
    user: process.env.NEO4J_USER || 'neo4j',
    password: process.env.NEO4J_PASSWORD || '',
  },
  qdrant: {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
    apiKey: process.env.QDRANT_API_KEY,
    collection: process.env.QDRANT_COLLECTION || 'knowledge_chunks',
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },
  ai: {
    provider: process.env.AI_PROVIDER || 'openrouter',
    baseUrl: process.env.AI_BASE_URL || 'https://openrouter.ai/api/v1',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'openai/gpt-4o-mini',
    embeddingModel: process.env.AI_EMBEDDING_MODEL || 'openai/text-embedding-3-small',
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'dev-secret-key',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  app: {
    url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
  },
  chunking: {
    maxChunkSize: 1000,
    chunkOverlap: 200,
    minChunkSize: 100,
  },
  search: {
    vectorTopK: 20,
    graphDepth: 2,
    maxResults: 10,
  },
} as const;
