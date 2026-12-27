# RepoDecode Architecture

RepoDecode is a full-stack AI codebase intelligence platform that combines multi-source repository ingestion, cloud-native Node.js Retrieval-Augmented Generation (RAG), interactive Monaco code editing, and deterministic React Flow architecture visualization.

---

## 1. Overall System Architecture

```mermaid
flowchart TB
    User["Developer / End User"] -->|"HTTPS"| Vercel["Vercel CDN — React 18 + Vite 5 SPA"]

    subgraph Frontend["Frontend (React 18 + Vite 5)"]
        Router["Lazy Routes (Login, Register, Dashboard, Workspace)"]
        Readiness["Cold-Start Readiness Polling (/health/ready, 75s deadline)"]
        Explorer["Memoized File Explorer"]
        Monaco["Monaco Editor (Lazy)"]
        RFlow["React Flow WorkflowDiagram (Lazy)"]
    end

    Vercel --> Frontend
    Frontend -->|"REST + SSE (Bearer JWT)"| Render["Render — Node.js 20+ Express API"]

    subgraph Backend["Backend Services (Express 4)"]
        Auth["JWT Protect + Rate Limiter + authorizeRepoOwner"]
        DbGuard["requireDbReady (HTTP 503 if DB Disconnected)"]
        Ingest["Ingestion (GitHub / ZIP / Folder) + FileSecurity"]
        RAG["Node.js RAG Pipeline (Chunker, Scheduler, VectorStore)"]
        Workflow["Workflow Service (Deterministic Layer Analyzer)"]
        AI["AI Orchestration (TokenBudget + Groq SSE Streaming)"]
    end

    Render --> Backend
    Backend -->|"Mongoose 9 ODM"| Atlas[("MongoDB Atlas\nusers, repositories, repositoryfiles,\nvectorchunks, chatsessions, embeddingquotas")]
    Ingest -->|"GitHub REST + Raw API"| GitHub["GitHub API"]
    RAG -->|"Batch & Query Embeddings"| Gemini["Google Gemini Embeddings API"]
    AI -->|"Streaming Chat Inference"| Groq["Groq Cloud LLM API"]
```

---

## 2. Repository Ingestion Lifecycle

RepoDecode supports three ingestion paths—public GitHub repositories, `.zip` archives, and local folder uploads—all normalized through `backend/utils/fileSecurity.js` and persisted to `Repository` + `RepositoryFile`.

```mermaid
flowchart LR
    subgraph Sources["Ingestion Sources"]
        GH["GitHub URL\nPOST /api/repositories/import-github"]
        ZIP["ZIP Archive (<= 10 MB)\nPOST /api/repositories/upload-zip"]
        DIR["Local Folder (<= 15 MB JSON)\nPOST /api/repositories/upload"]
    end

    GH -->|"Validate Public Repo\nTree API + Size Prefilter\n(Concurrency <= 6, Max 50 files)"| Sec["fileSecurity.js\nPath Traversal, Binary,\nSensitive (.env/.pem/.key) & Size Checks"]
    ZIP -->|"adm-zip Extraction\n<= 1,000 entries, <= 25 MB uncompressed"| Sec
    DIR -->|"Normalize & Validate Paths"| Sec

    Sec -->|"<= 100 files, <= 512 KB/file"| Persist["Persist Repository + RepositoryFile\n(indexingStatus: 'pending')"]
    Persist -->|"triggerBackgroundIndexing()\nsetImmediate (Non-blocking)"| RAGStart["Background RAG Indexing"]
```

---

## 3. Cloud-Native Node.js RAG Architecture

RepoDecode implements its RAG pipeline directly in Node.js (`backend/rag/`) backed by MongoDB Atlas, avoiding separate Python/ChromaDB runtime dependencies in production.

### Repository Indexing Pipeline

1. **Ingestion & Validation**: Validated source files are persisted in `RepositoryFile` documents; repository metadata is stored in `Repository`.
2. **Language-Aware Chunking**: `chunker.js` splits source files into overlapping chunks (default `1,000` chars, `150` overlap, capped at `500` chunks per repository) with deterministic `chunkId` and `contentHash`.
3. **Incremental Content-Hash Diffing**: `getExistingChunkHashes()` queries existing `VectorChunk` hashes so unchanged chunks are skipped during re-indexing.
4. **Quota-Aware Batch Embedding & LRU Cache**: `embeddingScheduler.js` enforces conservative free-tier budgets (`60` RPM, `24,000` TPM, `850` RPD tracked in `EmbeddingQuota`, concurrency `1`, `1,000 ms` minimum interval) with an in-memory LRU cache (`500` entries) and priority queuing (interactive queries ahead of background indexing).
5. **Checkpointed Persistence**: Embeddings (`gemini-embedding-001`, `768` dimensions) are upserted in batches via `VectorChunk.bulkWrite` and stale chunks are pruned. Interrupted jobs can be resumed via `POST /api/repositories/:id/reindex`.

```mermaid
flowchart LR
    Files["Validated Source Files"] --> Chunker["chunker.js\n(1,000 chars / 150 overlap + Content Hash)"]
    Chunker --> Diff["getExistingChunkHashes()\nSkip Unchanged Chunks"]
    Diff --> Scheduler["embeddingScheduler.js\n(60 RPM / 24k TPM / 850 RPD + 500 LRU)"]
    Scheduler --> Gemini["Gemini Embeddings\n(gemini-embedding-001, 768d)"]
    Gemini --> Store["MongoDB VectorChunk\n(bulkWrite Upsert + Stale Prune)"]
    Store --> Status["Repository Status\n(indexed / failed / chunkCount)"]
```

### Query Execution & Retrieval Pipeline

1. **Authorization & Rate Limiting**: `protect`, `aiChatLimiter` (`30` req / 15 min), and `authorizeRepoOwner` verify JWT identity and repository ownership.
2. **Query Embedding**: User questions generate a `RETRIEVAL_QUERY` embedding at high priority.
3. **Similarity Search**:
   - **Default (`VECTOR_SEARCH_MODE=cosine`)**: Bounded Node.js cosine similarity across up to `2,000` `VectorChunk` records scoped by `{ owner, repository, embeddingModel, dimensions }` (compatible with MongoDB Atlas Free M0 without manual Atlas vector index setup).
   - **Optional (`VECTOR_SEARCH_MODE=atlas`)**: Executes MongoDB `$vectorSearch` aggregation when configured.
4. **Keyword Fallback**: If the embedding key is missing, indexing is incomplete, or no vectors exist, `retrieveRelevantContext()` falls back to `contextBuilder.js` keyword relevance scoring and labels the retrieval mode transparently in the response.
5. **Token-Budgeted LLM Streaming**: `tokenBudget.js` allocates context and history budgets within model TPM limits, wraps retrieved snippets as untrusted data blocks, and streams responses via Groq (`openai/gpt-oss-20b` for chat, `openai/gpt-oss-120b` for code-heavy modes) over SSE (`MAX_CONCURRENT_AI_STREAMS=5`).

```mermaid
sequenceDiagram
    participant U as Developer
    participant API as Express /api/chat/:repoId
    participant RAG as RAG Pipeline
    participant DB as MongoDB VectorChunk
    participant LLM as Groq LLM

    U->>API: POST question + agentMode
    API->>RAG: retrieveRelevantContext(repo, files, query)
    alt Semantic Vectors Available
        RAG->>DB: similaritySearch (cosine / atlas)
        DB-->>RAG: Top-K relevant chunks
    else Unindexed / Provider Unavailable
        RAG->>RAG: contextBuilder.js keyword fallback
    end
    RAG-->>API: Budgeted context + file citations
    API->>LLM: Stream budgeted prompt + history
    LLM-->>U: SSE chunk stream + citations + [DONE]
```

---

## 4. Startup & Cold-Start Recovery Lifecycle

Render Free instances spin down after inactivity. RepoDecode coordinates backend readiness guards with bounded frontend polling so requests do not fail silently during spin-up:

```mermaid
sequenceDiagram
    participant FE as Frontend (api.js)
    participant API as Express (server.js)
    participant DB as MongoDB Atlas (db.js)

    Note over API,DB: Startup: validateEnv() -> app.listen(PORT) -> connectDB(maxAttempts=3, serverSelectionTimeoutMS=20000)
    FE->>API: GET /health/ready (12s per-req timeout, 75s deadline)
    alt DB Not Connected Yet
        API-->>FE: 503 { status: "not_ready", db: "disconnected" }
        Note over FE: Show warming banner ("The server is starting up...") & retry with backoff
    else DB Connected (readyState === 1)
        Note over API,DB: recoverStaleIndexingJobs() marks interrupted 'indexing' repos as 'failed'
        API-->>FE: 200 { status: "ready", db: "connected" }
        FE->>API: Submit Auth / Protected API Request
    end
```

- **Backend (`backend/config/db.js` & `backend/server.js`)**: `connectDB()` uses `serverSelectionTimeoutMS: 20000`, `socketTimeoutMS: 45000`, and up to `3` bounded attempts (`1s`, `2s` backoff). Non-health `/api/*` routes pass through `requireDbReady`, returning HTTP `503` until `mongoose.connection.readyState === 1`. Fatal startup failures, `unhandledRejection`, and `uncaughtException` trigger `gracefulShutdown()` with a non-zero exit code.
- **Frontend (`frontend/src/config/api.js`)**: `ensureBackendReady()` deduplicates concurrent `/health/ready` checks, caches readiness for `15s`, polls with bounded exponential backoff (`1.5s, 3s, 5s, 8s, 10s`) up to a `75s` overall deadline, and surfaces clear warming/unavailable messages without auto-retrying non-idempotent `POST` auth requests.

> **Note:** Timeout and deadline values bound waiting behavior; they do not guarantee specific response times under external network or free-tier platform spin-up delays.

---

## 5. Database Architecture

RepoDecode uses **MongoDB Atlas** with **Mongoose 9**. References between collections are **logical `ObjectId` references** enforced at the application/middleware layer (`authorizeRepoOwner`), not database-enforced relational foreign keys.

```mermaid
erDiagram
    User ||--o{ Repository : "owns (Repository.owner)"
    User ||--o{ RepositoryFile : "owns (RepositoryFile.owner)"
    User ||--o{ VectorChunk : "owns (VectorChunk.owner)"
    User ||--o{ ChatSession : "participates (ChatSession.user)"
    Repository ||--o{ RepositoryFile : "contains (RepositoryFile.repository)"
    Repository ||--o{ VectorChunk : "indexes (VectorChunk.repository)"
    Repository ||--o{ ChatSession : "has (ChatSession.repository)"

    User {
        ObjectId _id PK
        string username UK
        string email UK
        string password
    }
    Repository {
        ObjectId _id PK
        ObjectId owner FK
        string name
        string source
        string indexingStatus
        number fileCount
        number chunkCount
    }
    RepositoryFile {
        ObjectId _id PK
        ObjectId repository FK
        ObjectId owner FK
        string path
        string language
        number sizeBytes
    }
    VectorChunk {
        ObjectId _id PK
        ObjectId repository FK
        ObjectId owner FK
        string chunkId
        string contentHash
        number[] embedding
        string embeddingModel
        number dimensions
    }
    ChatSession {
        ObjectId _id PK
        ObjectId repository FK
        ObjectId user FK
        array messages
    }
    EmbeddingQuota {
        ObjectId _id PK
        string dayKey UK
        number count
    }
```

| Collection | Model | Responsibility & Key Indexes |
|---|---|---|
| `users` | `User` | User accounts & `bcryptjs` password hashes. Unique indexes on `username` and `email`. |
| `repositories` | `Repository` | Repository metadata, ingestion source (`upload` \| `github`), and RAG indexing status/checkpoint metadata. Compound index `{ owner: 1, createdAt: -1 }`. |
| `repositoryfiles` | `RepositoryFile` | Persistent source file contents for workspace exploration & Monaco editing. Unique index `{ repository: 1, path: 1 }`; query index `{ owner: 1, repository: 1 }`. |
| `vectorchunks` | `VectorChunk` | Chunked source text, `contentHash`, and `768`-dim embeddings. Unique index `{ repository: 1, chunkId: 1 }`; retrieval index `{ owner: 1, repository: 1, embeddingModel: 1, dimensions: 1 }`. |
| `chatsessions` | `ChatSession` | Per-user, per-repository conversation history (`sender`, `text`, `createdAt`). Compound index `{ repository: 1, user: 1 }`. |
| `embeddingquotas` | `EmbeddingQuota` | Daily (Pacific Time `dayKey`) embedding request counter for free-tier RPD budget enforcement. Unique index on `dayKey`. |

---

## 6. Workflow Visualization Architecture

`backend/services/workflowService.js` performs deterministic static categorization of repository file paths into architectural layers (`Frontend`, `Backend`, `Database`, `AI / RAG Engine`) alongside sampled file nodes and dependency edges.

```mermaid
flowchart LR
    RepoFiles["Repository Files"] --> Analyzer["workflowService.js\nDeterministic Layer Categorization"]
    Analyzer --> Graph["Nodes & Edges JSON"]
    Graph --> LazyModal["Workspace Lazy Modal\n(React.lazy WorkflowDiagram)"]
    LazyModal --> RFlow["React Flow\n(Memoized + onlyRenderVisibleElements > 35)"]
```

- **Optimization**: `WorkflowDiagram.jsx` is lazy-loaded only when the workflow modal is opened, wrapped in `React.memo`, enables `onlyRenderVisibleElements` for graphs exceeding `35` nodes, and defaults `MiniMap` to closed above `60` nodes with an on-demand toggle.
- **Scope Note**: Generated workflow diagrams are heuristic structural overviews derived from file paths and do not guarantee complete runtime execution fidelity.

---

## 7. Security Architecture

- **Authentication**: Password hashing via `bcryptjs` and stateless JWT Bearer tokens (`30d` expiration, signed with `JWT_SECRET`).
- **Authorization (IDOR Prevention)**: `authorizeRepoOwner` validates MongoDB `ObjectId` format and enforces `repository.owner === req.user._id` on all repository, file, workflow, and chat endpoints.
- **Upload & Archive Hardening (`fileSecurity.js`)**: Enforces `10 MB` max ZIP size, `25 MB` max uncompressed size, `512 KB` max per-file size, `1,000` max archive entries, `100` max files per repository, path traversal rejection (`..`, absolute paths, drive letters, null bytes), binary filtering, and exclusion of dependency/secret directories (`node_modules`, `.git`, `.env`, `.pem`, `.key`).
- **GitHub API Protection (`githubClient.js`)**: Blocks non-public repositories, restricts `GITHUB_TOKEN` strictly to `api.github.com` origins, blocks untrusted redirects, and normalizes rate-limit `403` responses.
- **Network & Abuse Controls**: Explicit CORS allowlist (`FRONTEND_URL`, `ALLOWED_ORIGINS`, local dev origins), `trust proxy` support, route-specific `express-rate-limit` limiters (`auth`, `aiChat`, `upload`, `githubImport`), and production error sanitization (no stack traces or secrets leaked).
