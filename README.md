# Knowledge Graph Search Platform

<div align="center">

![Knowledge Graph Logo](https://img.shields.io/badge/Knowledge-Graph-emerald?style=for-the-badge&logo=neo4j&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-7-green?style=for-the-badge&logo=mongodb&logoColor=white)
![Neo4j](https://img.shields.io/badge/Neo4j-5-blue?style=for-the-badge&logo=neo4j&logoColor=white)

**AI-Powered Enterprise Knowledge Graph Search Platform**

_Transform unstructured organizational knowledge into a queryable knowledge graph with semantic search and conversational reasoning._

[Features](#-features) • [Architecture](#-architecture) • [Installation](#-installation) • [API Keys Setup](#-api-keys-setup) • [Usage](#-usage) • [API Reference](#-api-reference)

</div>

---

## Overview

The Knowledge Graph Search Platform converts unstructured organizational knowledge (documents, conversations, PRs, decisions) into a searchable knowledge graph. It enables enterprise teams to:

- **Ask Natural Language Questions**: "Why did we choose Kafka over RabbitMQ in the payments service?"
- **Trace Decision History**: "Who took the architecture decision for checkout service redesign?"
- **Discover Connections**: "What decisions were made about database sharding last year?"

### Response Format

Every query returns:

- **Decision Summary** - Synthesized answer from multiple sources
- **Linked Documents** - Source documents with relevance scores
- **People Involved** - Key stakeholders and decision makers
- **Timeline Trail** - Chronological evolution of decisions
- **Graph Neighborhood** - Related entities and connections

---

## Features

### Core Capabilities

| Feature                    | Description                                           |
| -------------------------- | ----------------------------------------------------- |
| **Multi-Source Ingestion** | PDF, Markdown, Slack threads, GitHub PRs, Confluence  |
| **Entity Extraction**      | Services, teams, decisions, risks, tools, databases   |
| **Relationship Mapping**   | AFFECTS, OWNS, DECIDED_BY, DEPENDS_ON, RELATED_TO     |
| **Hybrid Search**          | Vector similarity + Graph traversal + Recency ranking |
| **Conversational Q&A**     | Streaming answers with citations and evidence         |
| **Graph Visualization**    | Interactive force-directed graph exploration          |

### Technical Highlights

- **Streaming Responses** - Real-time SSE for chat completions
- **Org-Scoped RBAC** - Role-based access control per organization
- **Async Processing** - Queue-based ingestion with BullMQ
- **Hybrid Retrieval** - Combines semantic + graph + temporal signals

---

## Architecture

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                       │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                  │
│  │   Chat Interface│  │ Graph Explorer  │  │ Document Manager│                  │
│  │   (Q&A + SSE)   │  │ (Force Graph)   │  │ (Upload/Search) │                  │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘                  │
└───────────┼────────────────────┼────────────────────┼───────────────────────────┘
            │                    │                    │
            ▼                    ▼                    ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              API LAYER (Next.js App Router)                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │ /api/chat   │  │ /api/graph  │  │ /api/search │  │ /api/ingest │             │
│  │ (Streaming) │  │ (Cypher)    │  │ (Hybrid)    │  │ (Jobs)      │             │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
└─────────┼────────────────┼────────────────┼────────────────┼────────────────────┘
          │                │                │                │
          ▼                ▼                ▼                ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              SERVICE LAYER                                      │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                        Hybrid Retrieval Engine                          │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │    │
│  │  │   Vector    │  │    Graph    │  │   Recency   │  │   Ranking   │     │    │
│  │  │   Search    │──│  Traversal  │──│   Scoring   │──│   Fusion    │     │    │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘     │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                        Ingestion Pipeline                               │    │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐        │    │
│  │  │ Parser  │─▶│ Chunker │─▶│  Entity │─▶│Embedding│─▶│ Indexer │        │    │
│  │  │         │  │         │  │Extractor│  │Generator│  │         │        │    │
│  │  └─────────┘  └─────────┘  └─────────┘  └─────────┘  └─────────┘        │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              DATA LAYER                                         │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐                  │
│  │     MongoDB     │  │      Neo4j      │  │     Qdrant      │                  │
│  │                 │  │                 │  │                 │                  │
│  │  • Users        │  │  • Entities     │  │  • Vectors      │                  │
│  │  • Organizations│  │  • Relationships│  │  • Embeddings   │                  │
│  │  • Documents    │  │  • Graph Schema │  │  • Similarity   │                  │
│  │  • Jobs         │  │                 │  │    Search       │                  │
│  │  • Sessions     │  │                 │  │                 │                  │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘                  │
└─────────────────────────────────────────────────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              AI LAYER                                           │
│  ┌─────────────────────────────────────────────────────────────────────────┐    │
│  │                     OpenRouter API (LLM Provider)                       │    │
│  │  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐          │    │
│  │  │   Embeddings    │  │  Chat Completion │  │ Entity Extraction│        │    │
│  │  │ text-embedding  │  │   gpt-4o-mini   │  │   (Structured)  │          │    │
│  │  │   -3-small      │  │                 │  │                 │          │    │
│  │  └─────────────────┘  └─────────────────┘  └─────────────────┘          │    │
│  └─────────────────────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Data Flow Diagram

```
                                    INGESTION FLOW
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  Upload  │────▶│  Parse   │────▶│  Chunk   │────▶│ Extract  │────▶│  Index   │
│   File   │     │ Document │     │   Text   │     │ Entities │     │ Vectors  │
└──────────┘     └──────────┘     └──────────┘     └──────────┘     └──────────┘
     │                │                │                │                │
     │                ▼                ▼                ▼                ▼
     │          ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
     │          │  MongoDB │     │  MongoDB │     │  Neo4j   │     │  Qdrant  │
     │          │ raw_text │     │  chunks  │     │  graph   │     │ vectors  │
     │          └──────────┘     └──────────┘     └──────────┘     └──────────┘
     │
     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                              QUERY FLOW                                      │
│                                                                              │
│  ┌─────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐        │
│  │  User   │───▶│  Generate   │───▶│   Vector    │───▶│   Graph     │        │
│  │  Query  │    │  Embedding  │    │   Search    │    │  Traversal  │        │
│  └─────────┘    └─────────────┘    └─────────────┘    └─────────────┘        │
│                                           │                 │                │
│                                           ▼                 ▼                │
│                                    ┌─────────────────────────────┐           │
│                                    │      Rank & Fuse Results    │           │
│                                    │  (vector + graph + recency) │           │
│                                    └──────────────┬──────────────┘           │
│                                                   │                          │
│                                                   ▼                          │
│                                    ┌─────────────────────────────┐           │
│                                    │    LLM Answer Generation    │           │
│                                    │   (with citations + SSE)    │           │
│                                    └──────────────┬──────────────┘           │
│                                                   │                          │
│                                                   ▼                          │
│                                    ┌─────────────────────────────┐           │
│                                    │      Streaming Response     │           │
│                                    │  answer + citations + graph │           │
│                                    └─────────────────────────────┘           │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Entity Relationship Model

```
                              KNOWLEDGE GRAPH SCHEMA

    ┌─────────────┐         DECIDES          ┌─────────────┐
    │   PERSON    │─────────────────────────▶│  DECISION   │
    │             │                          │             │
    │  • name     │◀─────────────────────────│  • name     │
    │  • role     │        DECIDED_BY        │  • date     │
    └─────────────┘                          │  • reason   │
          │                                  └─────────────┘
          │                                        │
          │ OWNS                                   │ AFFECTS
          │                                        │
          ▼                                        ▼
    ┌─────────────┐                          ┌─────────────┐
    │   SERVICE   │◀─────────────────────────│   MODULE    │
    │             │        PART_OF           │             │
    │  • name     │                          │  • name     │
    │  • status   │─────────────────────────▶│  • version  │
    └─────────────┘        DEPENDS_ON        └─────────────┘
          │                                        │
          │                                        │
          │ DOCUMENTED_IN                          │ USES
          │                                        │
          ▼                                        ▼
    ┌─────────────┐                          ┌─────────────┐
    │  DOCUMENT   │                          │    TOOL     │
    │             │                          │             │
    │  • title    │                          │  • name     │
    │  • source   │                          │  • type     │
    └─────────────┘                          └─────────────┘

                         ENTITY TYPES
    ┌────────────────────────────────────────────────────────┐
    │  service  │  system  │  team   │  module  │  decision  │
    ├────────────────────────────────────────────────────────┤
    │   risk    │ incident │deadline │   tool   │  database  │
    ├────────────────────────────────────────────────────────┤
    │   infra   │  person  │  topic  │   epic   │  project   │
    └────────────────────────────────────────────────────────┘

                       RELATIONSHIP TYPES
    ┌────────────────────────────────────────────────────────┐
    │  AFFECTS  │   OWNS   │ RESPONSIBLE_FOR │  RELATED_TO   │
    ├────────────────────────────────────────────────────────┤
    │DEPENDS_ON │DECIDED_BY│ IMPLEMENTED_BY  │DOCUMENTED_IN  │
    ├────────────────────────────────────────────────────────┤
    │DISCUSSED_IN│ PART_OF │   CREATED_BY    │   REPLACED    │
    └────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer           | Technology                         | Purpose                            |
| --------------- | ---------------------------------- | ---------------------------------- |
| **Frontend**    | Next.js 15, React 19, Tailwind CSS | UI, SSR, Streaming                 |
| **Backend**     | Next.js API Routes, TypeScript     | REST API, SSE                      |
| **Document DB** | MongoDB                            | Users, Documents, Jobs, Sessions   |
| **Graph DB**    | Neo4j                              | Entities, Relationships, Traversal |
| **Vector DB**   | Qdrant                             | Embeddings, Similarity Search      |
| **AI Provider** | OpenRouter (GPT-4o-mini)           | LLM, Embeddings                    |
| **Queue**       | BullMQ + Redis                     | Async Job Processing               |
| **Auth**        | JWT (jose)                         | Authentication, RBAC               |

---

## Installation

### Prerequisites

- **Node.js** 18+ or **Bun** 1.0+
- **MongoDB** 6.0+ (local or Atlas)
- **Neo4j** 5.0+ (local or Aura)
- **Qdrant** 1.7+ (local or Cloud)
- **Redis** 7.0+ (for BullMQ queues)

### Step 1: Clone Repository

```bash
git clone https://github.com/Saurabhdixit93/Graph-Search-Platform.git
cd Graph-Search-Platform
```

### Step 2: Install Dependencies

```bash
# Using npm
npm install

# Using bun (recommended)
bun install
```

### Step 3: Environment Setup

```bash
# Copy example environment file
cp .env.example .env
```

### Step 4: Configure Environment Variables

Edit `.env` with your credentials (see [API Keys Setup](#-api-keys-setup) below):

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/knowledge-graph

# Neo4j
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your-password

# Qdrant Vector DB
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=your-api-key
QDRANT_COLLECTION=knowledge_chunks

# Redis (for BullMQ)
REDIS_URL=redis://localhost:6379

# AI Provider (OpenRouter)
AI_PROVIDER=openrouter
AI_BASE_URL=https://openrouter.ai/api/v1
AI_API_KEY=your-openrouter-api-key
AI_MODEL=openai/gpt-4o-mini
AI_EMBEDDING_MODEL=openai/text-embedding-3-small

# Auth
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_EXPIRES_IN=7d

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Step 5: Start Development Server

```bash
# Using npm
npm run dev

# Using bun
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## API Keys Setup

### 1. OpenRouter API Key (Required)

OpenRouter provides access to multiple LLM providers through a single API.

**Steps to get your API key:**

1. Go to [https://openrouter.ai](https://openrouter.ai)
2. Click **"Sign Up"** or **"Sign In"** (supports Google, GitHub OAuth)
3. Navigate to **"Keys"** in the dashboard sidebar
4. Click **"Create Key"**
5. Give your key a name (e.g., "Knowledge Graph Platform")
6. Copy the generated API key

**Add to `.env`:**

```env
AI_PROVIDER=openrouter
AI_BASE_URL=https://openrouter.ai/api/v1
AI_API_KEY=sk-or-v1-xxxxxxxxxxxxxxxxxxxxxxxxxxxx
AI_MODEL=openai/gpt-4o-mini
AI_EMBEDDING_MODEL=openai/text-embedding-3-small
```

**Available Models:**
| Model | Use Case | Cost |
|-------|----------|------|
| `openai/gpt-4o-mini` | Chat completion (default) | $0.15/$0.60 per 1M tokens |
| `openai/gpt-4o` | Higher quality responses | $2.50/$10 per 1M tokens |
| `anthropic/claude-3-haiku` | Fast responses | $0.25/$1.25 per 1M tokens |
| `openai/text-embedding-3-small` | Embeddings | $0.02 per 1M tokens |

---

### 2. MongoDB Setup

#### Option A: Local MongoDB

```bash
# Install MongoDB (macOS)
brew tap mongodb/brew
brew install mongodb-community@7.0
brew services start mongodb-community@7.0

# Verify installation
mongosh --eval "db.version()"
```

**Add to `.env`:**

```env
MONGODB_URI=mongodb://localhost:27017/knowledge-graph
```

#### Option B: MongoDB Atlas (Cloud)

1. Go to [https://cloud.mongodb.com](https://cloud.mongodb.com)
2. Sign up or log in
3. Create a new **Free Tier** cluster (M0)
4. Click **"Connect"** → **"Connect your application"**
5. Copy the connection string

**Add to `.env`:**

```env
MONGODB_URI=mongodb+srv://username:password@cluster.xxxxx.mongodb.net/knowledge-graph?retryWrites=true&w=majority
```

**Important:** Replace `<password>` with your database user password.

---

### 3. Neo4j Setup

#### Option A: Local Neo4j (Docker)

```bash
# Run Neo4j in Docker
docker run -d \
  --name neo4j \
  -p 7474:7474 \
  -p 7687:7687 \
  -e NEO4J_AUTH=neo4j/your-password \
  -e NEO4J_PLUGINS='["apoc"]' \
  neo4j:5

# Access Neo4j Browser at http://localhost:7474
```

**Add to `.env`:**

```env
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your-password
```

#### Option B: Neo4j Aura (Cloud)

1. Go to [https://neo4j.com/cloud/aura](https://neo4j.com/cloud/aura)
2. Sign up for a **Free Tier** instance
3. Create a new database
4. Download the credentials file or copy from the dashboard

**Add to `.env`:**

```env
NEO4J_URI=neo4j+s://xxxxx.databases.neo4j.io
NEO4J_USER=neo4j
NEO4J_PASSWORD=your-aura-password
```

---

### 4. Qdrant Setup

#### Option A: Local Qdrant (Docker)

```bash
# Run Qdrant in Docker
docker run -d \
  --name qdrant \
  -p 6333:6333 \
  -p 6334:6334 \
  qdrant/qdrant:latest

# Verify at http://localhost:6333/dashboard
```

**Add to `.env`:**

```env
QDRANT_URL=http://localhost:6333
QDRANT_COLLECTION=knowledge_chunks
```

#### Option B: Qdrant Cloud

1. Go to [https://cloud.qdrant.io](https://cloud.qdrant.io)
2. Sign up and create a **Free Tier** cluster
3. Create a new cluster and wait for provisioning
4. Go to **"Data Access Control"** → **"API Keys"**
5. Create a new API key

**Add to `.env`:**

```env
QDRANT_URL=https://xxxxx-xxxxx.aws.cloud.qdrant.io:6333
QDRANT_API_KEY=your-qdrant-api-key
QDRANT_COLLECTION=knowledge_chunks
```

---

### 5. Redis Setup

#### Option A: Local Redis

```bash
# Install Redis (macOS)
brew install redis
brew services start redis

# Verify installation
redis-cli ping
# Should return: PONG
```

**Add to `.env`:**

```env
REDIS_URL=redis://localhost:6379
```

#### Option B: Upstash Redis (Cloud)

1. Go to [https://upstash.com](https://upstash.com)
2. Sign up and create a new Redis database
3. Copy the Redis URL from the dashboard

**Add to `.env`:**

```env
REDIS_URL=rediss://default:xxxxx@xxxxx.upstash.io:6379
```

---

### 6. Slack Integration (Optional)

To import Slack threads and channels:

1. Go to [https://api.slack.com/apps](https://api.slack.com/apps)
2. Click **"Create New App"** → **"From scratch"**
3. Add the following **Bot Token Scopes**:
   - `channels:history`
   - `channels:read`
   - `groups:history`
   - `groups:read`
4. Install the app to your workspace
5. Copy the **Bot User OAuth Token**

**Add to `.env`:**

```env
SLACK_BOT_TOKEN=xoxb-xxxxxxxxxxxx-xxxxxxxxxxxx-xxxxxxxxxxxxxxxxxxxxxxxx
SLACK_SIGNING_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

### 7. GitHub Integration (Optional)

To import PR discussions:

1. Go to [https://github.com/settings/tokens](https://github.com/settings/tokens)
2. Click **"Generate new token (classic)"**
3. Select scopes:
   - `repo` (for private repos) or `public_repo` (for public only)
4. Copy the generated token

**Add to `.env`:**

```env
GITHUB_TOKEN=ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## Usage

### 1. Register an Account

1. Open [http://localhost:3000](http://localhost:3000)
2. Click **"Get Started"**
3. Fill in your details and organization name
4. Click **"Create Account"**

### 2. Upload Documents

1. Navigate to the **Documents** tab (file icon in sidebar)
2. Click **"Upload"**
3. Select PDF, Markdown, or TXT files
4. Wait for processing to complete (status: pending → completed)

### 3. Ask Questions

1. Navigate to the **Chat** tab (message icon in sidebar)
2. Type a question like:
   - "Why did we choose Kafka over RabbitMQ?"
   - "Who is responsible for the payments service?"
   - "What architecture decisions were made last quarter?"
3. View the answer with citations, related entities, and graph context

### 4. Explore the Graph

1. Navigate to the **Graph** tab (branch icon in sidebar)
2. Search for an entity or click a node from chat results
3. Explore connections by clicking nodes
4. Zoom, pan, and filter by entity type

---

## API Reference

### Authentication

#### Register

```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@company.com",
  "password": "securepassword",
  "name": "John Doe",
  "orgName": "Acme Corp"
}
```

#### Login

```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@company.com",
  "password": "securepassword"
}
```

### Document Ingestion

#### Upload Document

```bash
POST /api/ingest
Content-Type: multipart/form-data

file: [binary]
sourceType: pdf | markdown | txt | slack_thread | github_pr
```

#### Get Job Status

```bash
GET /api/ingest/{jobId}
```

### Search

#### Hybrid Search

```bash
POST /api/search
Content-Type: application/json

{
  "query": "Why did we choose Kafka?",
  "filters": {
    "sourceTypes": ["pdf", "slack_thread"],
    "entityTypes": ["decision", "service"]
  }
}
```

### Graph

#### Get Entity Neighborhood

```bash
GET /api/graph?entityId={id}&depth=2
```

#### Search Entities

```bash
GET /api/graph?search=kafka&types=service,tool
```

### Chat (Streaming)

#### Ask Question

```bash
POST /api/chat
Content-Type: application/json

{
  "query": "What decisions were made about database sharding?",
  "sessionId": "optional-session-id"
}

# Returns: Server-Sent Events stream
```

---

## Project Structure

```
knowledge-graph-platform/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/                # API Routes
│   │   │   ├── auth/           # Authentication endpoints
│   │   │   ├── chat/           # Streaming Q&A
│   │   │   ├── documents/      # Document CRUD
│   │   │   ├── graph/          # Graph queries
│   │   │   ├── ingest/         # Ingestion jobs
│   │   │   └── search/         # Hybrid search
│   │   ├── login/              # Login page
│   │   ├── register/           # Registration page
│   │   └── page.tsx            # Main dashboard
│   │
│   ├── components/
│   │   ├── graph/              # Graph visualization
│   │   ├── knowledge/          # Chat, document explorer
│   │   └── ui/                 # Shadcn/ui components
│   │
│   ├── hooks/
│   │   └── use-auth.tsx        # Authentication context
│   │
│   ├── lib/
│   │   ├── ai/                 # AI services
│   │   │   ├── openai.ts       # LLM client (OpenRouter)
│   │   │   ├── extraction.ts   # Entity extraction
│   │   │   └── chunking.ts     # Text chunking
│   │   │
│   │   ├── db/                 # Database clients
│   │   │   ├── mongodb.ts      # MongoDB models
│   │   │   ├── neo4j.ts        # Neo4j graph operations
│   │   │   └── qdrant.ts       # Vector DB operations
│   │   │
│   │   ├── services/           # Business logic
│   │   │   ├── auth.ts         # Authentication
│   │   │   ├── ingestion.ts    # Document pipeline
│   │   │   ├── parser.ts       # File parsers
│   │   │   ├── retrieval.ts    # Hybrid search
│   │   │   └── integrations.ts # Slack, GitHub
│   │   │
│   │   └── config.ts           # Configuration
│   │
│   └── types/
│       └── index.ts            # TypeScript definitions
│
├── .env.example                # Environment template
├── package.json
└── README.md
```

---

## Troubleshooting

### Common Issues

| Issue                     | Solution                                               |
| ------------------------- | ------------------------------------------------------ |
| MongoDB connection failed | Check `MONGODB_URI` and ensure MongoDB is running      |
| Neo4j auth failed         | Verify `NEO4J_PASSWORD` matches your Neo4j setup       |
| Qdrant connection refused | Ensure Qdrant is running on port 6333                  |
| OpenRouter 401 error      | Check `AI_API_KEY` is valid and has credits            |
| Embeddings fail           | Verify `AI_EMBEDDING_MODEL` is supported by OpenRouter |

### Logs

```bash
# Check Next.js server logs
npm run dev

# Check MongoDB logs (local)
tail -f /usr/local/var/log/mongodb/mongo.log

# Check Neo4j logs (Docker)
docker logs neo4j

# Check Qdrant logs (Docker)
docker logs qdrant
```

---

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

<div align="center">

**Built with** ❤️ **for enterprise teams who value their organizational knowledge**

[Report Bug](https://github.com/Saurabhdixit93/Graph-Search-Platform.git/issues) • [Request Feature](https://github.com/Saurabhdixit93/Graph-Search-Platform.git/issues)

</div>
