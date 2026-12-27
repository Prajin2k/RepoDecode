# RepoDecode API Reference

Base URL (Local): `http://localhost:5000`  
Base URL (Production): `https://codebase-assistant-z8jh.onrender.com`

All protected routes require an `Authorization: Bearer <token>` header. Repository-scoped routes also enforce `authorizeRepoOwner` (`repository.owner === req.user._id` and valid MongoDB `ObjectId`). During backend startup before MongoDB is connected, database-dependent `/api/*` routes return HTTP `503` via `requireDbReady`.

---

## 1. Health & Readiness

| Method | Route | Auth | Description | Responses |
|---|---|---|---|---|
| `GET` | `/` | Public | Basic API running check (`AI Codebase Assistant API is running...`) | `200` text/html |
| `GET` | `/health` | Public | Liveness probe returning `{ status: "ok", uptime }` | `200` JSON |
| `GET` | `/health/ready` | Public | MongoDB readiness check (`readyState === 1`) | `200` `{ status: "ready", db: "connected" }` / `503` `{ status: "not_ready", db: "disconnected" }` |

---

## 2. Authentication (`/api/auth`)

Rate limit: `authLimiter` (`20` requests per `15` minutes by default).

### `POST /api/auth/register`
Creates a new user account and returns a signed `30d` JWT token.
- **Request Body**:
  ```json
  {
    "username": "alex_dev",
    "email": "alex@example.com",
    "password": "StrongPassword123!"
  }
  ```
- **Responses**:
  - `201 Created`: `{ "_id": "...", "username": "alex_dev", "email": "alex@example.com", "token": "<jwt>" }`
  - `400 Bad Request`: Missing fields, invalid email/password length (`minlength: 6`), or duplicate user.

### `POST /api/auth/login`
Authenticates an existing user by email or username.
- **Request Body**:
  ```json
  {
    "emailOrUsername": "alex@example.com",
    "password": "StrongPassword123!"
  }
  ```
- **Responses**:
  - `200 OK`: `{ "_id": "...", "username": "alex_dev", "email": "alex@example.com", "token": "<jwt>" }`
  - `401 Unauthorized`: Invalid credentials.

### `GET /api/auth/me`
Returns the authenticated user's profile (`protect` middleware required).
- **Responses**: `200 OK` `{ "_id": "...", "username": "...", "email": "..." }`, `401 Unauthorized` if token is missing/invalid.

---

## 3. Repositories (`/api/repositories`)

### `GET /api/repositories`
- **Auth**: Private (`protect`).
- **Behavior**: Returns the authenticated user's repositories (`.select('-files').lean()`, sorted by `createdAt: -1`).
- **Responses**: `200 OK` `[ { _id, name, description, source, fileCount, indexingStatus, chunkCount, createdAt } ]`.

### `GET /api/repositories/:id`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Behavior**: Returns repository metadata and `files` array from `RepositoryFile` storage.
- **Responses**: `200 OK`, `400` (invalid ID), `403` (not owner), `404` (not found).

### `POST /api/repositories/upload`
- **Auth**: Private (`protect`) · **Rate Limit**: `uploadLimiter` (`15` req / `15` min).
- **Validation**: `name` required, `files` array (`<= 100` files, `<= 512 KB` per file, path traversal & binary/secret exclusion via `fileSecurity.js`). JSON body limit: `15 MB`.
- **Request Body**:
  ```json
  {
    "name": "sample-service",
    "description": "Demo Express API",
    "files": [
      { "name": "server.js", "path": "src/server.js", "content": "import express from 'express';" }
    ]
  }
  ```
- **Responses**: `201 Created` (triggers non-blocking background RAG indexing), `400` validation error.

### `POST /api/repositories/import-github`
- **Auth**: Private (`protect`) · **Rate Limit**: `githubImportLimiter` (`15` req / `15` min).
- **Request Body**: `{ "name": "repo-name", "description": "Optional", "githubUrl": "https://github.com/owner/repo" }`.
- **Behavior**: Verifies public repository visibility, fetches Git tree, prefilters blobs by `MAX_FILE_BYTES`, downloads up to `50` files with bounded concurrency (`6`), persists, and starts background RAG indexing.
- **Responses**: `201 Created`, `400` invalid URL/private repo, `429` GitHub rate limit.

### `POST /api/repositories/upload-zip`
- **Auth**: Private (`protect`) · **Rate Limit**: `uploadLimiter` (`15` req / `15` min).
- **Request**: `multipart/form-data` with `file` (`.zip`, max `10 MB`) and optional `name`, `description`.
- **Validation**: `extractSafeZipFiles` enforces `<= 1,000` entries, `<= 25 MB` uncompressed total, and path-traversal/binary checks.
- **Responses**: `201 Created`, `400` invalid/oversized archive.

### `POST /api/repositories/:id/reindex`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Behavior**: Runs incremental/resumable semantic RAG indexing using content-hash diffing (`VectorChunk`).
- **Responses**: `200 OK` `{ "success": true, "status": "indexed", "chunkCount": 42 }`, `429` if Gemini daily quota is exhausted.

### `GET /api/repositories/:id/workflow`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Behavior**: Generates deterministic React Flow `{ nodes, edges }` architecture graph categorized by repository layers (`Frontend`, `Backend`, `Database`, `AI / RAG Engine`).
- **Responses**: `200 OK` `{ "nodes": [...], "edges": [...] }`.

### `DELETE /api/repositories/:id`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Behavior**: Deletes `Repository`, `RepositoryFile`, `VectorChunk`, and `ChatSession` records owned by the repository.
- **Responses**: `200 OK` `{ "message": "Repository removed" }`.

---

## 4. AI Chat & Workspace Files (`/api/chat`)

### `GET /api/chat/:repoId`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Behavior**: Returns or initializes the `ChatSession` (`messages` array) for the repository and user.

### `GET /api/chat/:repoId/file?path=<relativePath>`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Behavior**: Reads a single workspace file safely. Returns `200` `{ "success": true, "content": "..." }`, `400` invalid/traversal path, `404` file not found.

### `POST /api/chat/:repoId/file`
- **Auth**: Private (`protect` + `authorizeRepoOwner`).
- **Request Body**: `{ "path": "src/server.js", "content": "..." }`.
- **Behavior**: Persists edited file content and triggers incremental background file re-indexing (`reindexFileRAG`).
- **Responses**: `200 OK` `{ "success": true, "message": "File updated" }`, `400` invalid/sensitive/oversized path.

---

### `POST /api/chat/:repoId` (SSE Streaming Contract)

- **Auth**: Private (`protect` + `authorizeRepoOwner`) · **Rate Limit**: `aiChatLimiter` (`30` req / `15` min).
- **Concurrency Limit**: `MAX_CONCURRENT_AI_STREAMS` (default `5` concurrent streams per backend instance). Exceeding this returns `503 Service Unavailable`.
- **Request Body**:
  ```json
  {
    "message": "Explain how routes/tasks.js queries MongoDB.",
    "agentMode": "developer",
    "activeFile": "backend/routes/tasks.js"
  }
  ```
  - Supported `agentMode` API values: `'developer'` (UI: *Dev*), `'architect'` (*Architect*), `'debugger'` (*Debug*), `'optimizer'` (*Optimize*), `'generator'` (*Generate*).
- **Response Headers**:
  - `Content-Type: text/event-stream`
  - `Cache-Control: no-cache, no-transform`
  - `Connection: keep-alive`
  - `X-Accel-Buffering: no`
- **SSE Event Stream Format**:
  Each emitted frame uses standard `data: <payload>\n\n`:
  1. **Intro / Retrieval Banner & Citations Chunk**:
     `data: {"chunk":"*Retrieval: Semantic RAG (5 chunks)*\n\n**Sources:** `backend/routes/tasks.js`\n\n"}`
  2. **Workflow Payload (when architecture/diagram/workflow is requested)**:
     `data: {"workflow":{"nodes":[...],"edges":[...]}}`
  3. **Token Chunks**:
     `data: {"chunk":"The route handler in `backend/routes/tasks.js`..."}`
  4. **Token-Limit Continuation**: If Groq stops with `finish_reason === "length"`, `streamGroq` appends a continuation notice within the stream.
  5. **Mid-Stream Error (if headers already sent)**:
     `data: {"chunk":"\n\n⚠️ **Error:** The AI service is temporarily unable to process this request..."}`
  6. **Stream Termination**:
     `data: [DONE]`
- **Client Disconnect**: An `AbortController` listens for client disconnect/close and aborts the upstream Groq stream; `activeAiStreams` is decremented in `finally`.
