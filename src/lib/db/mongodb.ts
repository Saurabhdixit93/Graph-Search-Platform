import mongoose from 'mongoose';
import { config } from '@/lib/config';

declare global {
  // eslint-disable-next-line no-var
  var mongooseConnection: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
  };
}

const MONGODB_URI = config.mongodb.uri;

if (!global.mongooseConnection) {
  global.mongooseConnection = { conn: null, promise: null };
}

export async function connectToMongoDB(): Promise<typeof mongoose> {
  if (global.mongooseConnection.conn) {
    return global.mongooseConnection.conn;
  }

  if (!global.mongooseConnection.promise) {
    const opts = {
      bufferCommands: false,
    };

    global.mongooseConnection.promise = mongoose.connect(MONGODB_URI, opts);
  }

  try {
    global.mongooseConnection.conn = await global.mongooseConnection.promise;
  } catch (e) {
    global.mongooseConnection.promise = null;
    throw e;
  }

  return global.mongooseConnection.conn;
}

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  passwordHash: { type: String, required: true },
  avatarUrl: String,
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  role: { type: String, enum: ['owner', 'admin', 'member', 'viewer'], default: 'member' },
}, { timestamps: true });

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true },
  slug: { type: String, required: true, unique: true, index: true },
  settings: {
    allowedSources: [{ type: String }],
    embeddingModel: { type: String, default: 'text-embedding-3-small' },
    llmModel: { type: String, default: 'gpt-4-turbo-preview' },
    maxDocuments: { type: Number, default: 10000 },
    retentionDays: { type: Number, default: 365 },
  },
}, { timestamps: true });

const documentChunkSchema = new mongoose.Schema({
  id: { type: String, required: true },
  content: { type: String, required: true },
  startIndex: { type: Number, required: true },
  endIndex: { type: Number, required: true },
  vectorId: String,
  tokenCount: { type: Number, required: true },
}, { _id: false });

const entityMentionSchema = new mongoose.Schema({
  chunkId: { type: String, required: true },
  startOffset: { type: Number, required: true },
  endOffset: { type: Number, required: true },
  context: { type: String, required: true },
}, { _id: false });

const extractedEntitySchema = new mongoose.Schema({
  id: { type: String, required: true },
  type: { 
    type: String, 
    enum: ['service', 'system', 'team', 'module', 'decision', 'risk', 'incident', 'deadline', 'tool', 'database', 'infra', 'person', 'topic', 'epic', 'project'],
    required: true 
  },
  name: { type: String, required: true },
  confidence: { type: Number, required: true },
  mentions: [entityMentionSchema],
  graphNodeId: String,
}, { _id: false });

const documentSchema = new mongoose.Schema({
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  title: { type: String, required: true },
  sourceType: { 
    type: String, 
    enum: ['pdf', 'markdown', 'txt', 'google_doc', 'slack_thread', 'slack_channel', 'github_pr', 'confluence', 'jira', 'linear'],
    required: true 
  },
  sourceUrl: String,
  sourceId: String,
  rawContent: { type: String, required: true },
  processedContent: { type: String, default: '' },
  metadata: {
    author: String,
    createdDate: Date,
    lastModified: Date,
    pageCount: Number,
    wordCount: Number,
    channel: String,
    thread: String,
    participants: [String],
    tags: [String],
  },
  chunks: [documentChunkSchema],
  entities: [extractedEntitySchema],
  status: { 
    type: String, 
    enum: ['pending', 'processing', 'chunking', 'extracting', 'embedding', 'indexing', 'completed', 'failed'],
    default: 'pending',
    index: true
  },
  processedAt: Date,
}, { timestamps: true });

documentSchema.index({ orgId: 1, status: 1 });
documentSchema.index({ orgId: 1, sourceType: 1 });
documentSchema.index({ 'entities.name': 'text', title: 'text', processedContent: 'text' });

const jobStageSchema = new mongoose.Schema({
  name: { type: String, required: true },
  status: { type: String, enum: ['pending', 'running', 'completed', 'failed'], default: 'pending' },
  startedAt: Date,
  completedAt: Date,
  details: mongoose.Schema.Types.Mixed,
}, { _id: false });

const ingestionJobSchema = new mongoose.Schema({
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
  sourceType: { 
    type: String, 
    enum: ['pdf', 'markdown', 'txt', 'google_doc', 'slack_thread', 'slack_channel', 'github_pr', 'confluence', 'jira', 'linear'],
    required: true 
  },
  status: { 
    type: String, 
    enum: ['pending', 'processing', 'chunking', 'extracting', 'embedding', 'indexing', 'completed', 'failed'],
    default: 'pending',
    index: true
  },
  progress: { type: Number, default: 0 },
  error: String,
  stages: [jobStageSchema],
  completedAt: Date,
}, { timestamps: true });

const citationSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
  documentTitle: { type: String, required: true },
  chunkId: { type: String, required: true },
  excerpt: { type: String, required: true },
  relevance: { type: Number, required: true },
}, { _id: false });

const searchResultSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
  chunkId: { type: String, required: true },
  score: { type: Number, required: true },
  content: { type: String, required: true },
  highlights: [String],
}, { _id: false });

const searchQuerySchema = new mongoose.Schema({
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  query: { type: String, required: true },
  filters: {
    sourceTypes: [String],
    entityTypes: [String],
    dateRange: {
      start: Date,
      end: Date,
    },
    teams: [String],
    topics: [String],
  },
  results: [searchResultSchema],
  answer: String,
  citations: [citationSchema],
  responseTime: { type: Number, required: true },
}, { timestamps: true });

const chatMessageSchema = new mongoose.Schema({
  id: { type: String, required: true },
  role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
  content: { type: String, required: true },
  citations: [citationSchema],
  timestamp: { type: Date, default: Date.now },
}, { _id: false });

const chatSessionSchema = new mongoose.Schema({
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, default: 'New Chat' },
  messages: [chatMessageSchema],
}, { timestamps: true });

const auditLogSchema = new mongoose.Schema({
  orgId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, required: true, index: true },
  resource: { type: String, required: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId },
  details: mongoose.Schema.Types.Mixed,
  ipAddress: String,
  userAgent: String,
}, { timestamps: true });

export const User = mongoose.models.User || mongoose.model('User', userSchema);
export const Organization = mongoose.models.Organization || mongoose.model('Organization', organizationSchema);
export const Document = mongoose.models.Document || mongoose.model('Document', documentSchema);
export const IngestionJob = mongoose.models.IngestionJob || mongoose.model('IngestionJob', ingestionJobSchema);
export const SearchQuery = mongoose.models.SearchQuery || mongoose.model('SearchQuery', searchQuerySchema);
export const ChatSession = mongoose.models.ChatSession || mongoose.model('ChatSession', chatSessionSchema);
export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
