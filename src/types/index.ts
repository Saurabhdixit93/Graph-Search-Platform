export type EntityType = 
  | 'service' 
  | 'system' 
  | 'team' 
  | 'module' 
  | 'decision' 
  | 'risk' 
  | 'incident' 
  | 'deadline'
  | 'tool' 
  | 'database' 
  | 'infra' 
  | 'person'
  | 'topic'
  | 'epic'
  | 'project';

export type RelationshipType = 
  | 'AFFECTS' 
  | 'OWNS' 
  | 'RESPONSIBLE_FOR' 
  | 'RELATED_TO'
  | 'DEPENDS_ON'
  | 'DECIDED_BY'
  | 'IMPLEMENTED_BY'
  | 'DOCUMENTED_IN'
  | 'DISCUSSED_IN'
  | 'PART_OF'
  | 'CREATED_BY'
  | 'REPLACED'
  | 'CAUSED';

export type SourceType = 
  | 'pdf' 
  | 'markdown' 
  | 'txt' 
  | 'google_doc' 
  | 'slack_thread' 
  | 'slack_channel'
  | 'github_pr' 
  | 'confluence'
  | 'jira'
  | 'linear';

export type JobStatus = 
  | 'pending' 
  | 'processing' 
  | 'chunking' 
  | 'extracting' 
  | 'embedding' 
  | 'indexing' 
  | 'completed' 
  | 'failed';

export type UserRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface User {
  _id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  orgId: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface Organization {
  _id: string;
  name: string;
  slug: string;
  settings: OrgSettings;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrgSettings {
  allowedSources: SourceType[];
  embeddingModel: string;
  llmModel: string;
  maxDocuments: number;
  retentionDays: number;
}

export interface Document {
  _id: string;
  orgId: string;
  title: string;
  sourceType: SourceType;
  sourceUrl?: string;
  sourceId?: string;
  rawContent: string;
  processedContent: string;
  metadata: DocumentMetadata;
  chunks: DocumentChunk[];
  entities: ExtractedEntity[];
  status: JobStatus;
  createdAt: Date;
  updatedAt: Date;
  processedAt?: Date;
}

export interface DocumentMetadata {
  author?: string;
  createdDate?: Date;
  lastModified?: Date;
  pageCount?: number;
  wordCount?: number;
  channel?: string;
  thread?: string;
  participants?: string[];
  tags?: string[];
}

export interface DocumentChunk {
  id: string;
  content: string;
  startIndex: number;
  endIndex: number;
  embedding?: number[];
  vectorId?: string;
  tokenCount: number;
}

export interface ExtractedEntity {
  id: string;
  type: EntityType;
  name: string;
  confidence: number;
  mentions: EntityMention[];
  graphNodeId?: string;
}

export interface EntityMention {
  chunkId: string;
  startOffset: number;
  endOffset: number;
  context: string;
}

export interface ExtractedRelationship {
  id: string;
  sourceEntityId: string;
  targetEntityId: string;
  type: RelationshipType;
  confidence: number;
  evidence: string;
  documentId: string;
  chunkId: string;
}

export interface IngestionJob {
  _id: string;
  orgId: string;
  documentId: string;
  sourceType: SourceType;
  status: JobStatus;
  progress: number;
  error?: string;
  stages: JobStage[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface JobStage {
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startedAt?: Date;
  completedAt?: Date;
  details?: Record<string, unknown>;
}

export interface SearchQuery {
  _id: string;
  orgId: string;
  userId: string;
  query: string;
  filters?: SearchFilters;
  results: SearchResult[];
  answer?: string;
  citations?: Citation[];
  createdAt: Date;
  responseTime: number;
}

export interface SearchFilters {
  sourceTypes?: SourceType[];
  entityTypes?: EntityType[];
  dateRange?: { start: Date; end: Date };
  teams?: string[];
  topics?: string[];
}

export interface SearchResult {
  documentId: string;
  chunkId: string;
  score: number;
  content: string;
  highlights: string[];
  entities: ExtractedEntity[];
  graphContext: GraphNeighborhood;
}

export interface Citation {
  documentId: string;
  documentTitle: string;
  chunkId: string;
  excerpt: string;
  relevance: number;
}

export interface GraphNode {
  id: string;
  type: EntityType;
  name: string;
  properties: Record<string, unknown>;
  documentIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface GraphEdge {
  id: string;
  sourceId: string;
  targetId: string;
  type: RelationshipType;
  properties: Record<string, unknown>;
  weight: number;
  documentIds: string[];
  createdAt: Date;
}

export interface GraphNeighborhood {
  centerNode: GraphNode;
  nodes: GraphNode[];
  edges: GraphEdge[];
  depth: number;
}

export interface VectorSearchResult {
  id: string;
  score: number;
  payload: {
    documentId: string;
    chunkId: string;
    content: string;
    entityIds: string[];
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: Citation[];
  graphContext?: GraphNeighborhood;
  timestamp: Date;
}

export interface ChatSession {
  _id: string;
  orgId: string;
  userId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface RetrievalContext {
  query: string;
  vectorResults: VectorSearchResult[];
  graphNeighborhood: GraphNeighborhood;
  rankedChunks: RankedChunk[];
}

export interface RankedChunk {
  documentId: string;
  chunkId: string;
  content: string;
  score: number;
  recencyScore: number;
  graphRelevanceScore: number;
  entities: ExtractedEntity[];
}

export interface AnswerResponse {
  answer: string;
  summary: string;
  citations: Citation[];
  entities: ExtractedEntity[];
  decisions: DecisionTrail[];
  people: PersonInvolved[];
  timeline: TimelineEvent[];
  graphContext: GraphNeighborhood;
  confidence: number;
}

export interface DecisionTrail {
  decision: string;
  reason: string;
  date?: Date;
  documentId: string;
  people: string[];
  affectedComponents: string[];
}

export interface PersonInvolved {
  name: string;
  role?: string;
  involvement: string;
  documentIds: string[];
}

export interface TimelineEvent {
  date: Date;
  event: string;
  type: 'decision' | 'discussion' | 'implementation' | 'incident';
  documentId: string;
  entities: string[];
}
