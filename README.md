<!-- 1. Animated Product Hero -->
<div align="center">
  <img src="docs/assets/hero-banner.svg" alt="RepoDecode — AI-Powered Codebase Intelligence Platform (Decode. Understand. Build.)" width="100%" />

  <br /><br />

  <!-- 2. Quick Navigation Links -->
  <p>
    <a href="https://repodecode.vercel.app/"><strong>Live Demo</strong></a> ·
    <a href="https://dev.to/prajin2k/how-i-built-repodecode-an-ai-powered-codebase-assistant-using-rag-3ej1"><strong>Technical Article</strong></a> ·
    <a href="docs/ARCHITECTURE.md"><strong>Architecture</strong></a> ·
    <a href="docs/API.md"><strong>API Reference</strong></a> ·
    <a href="docs/PERFORMANCE.md"><strong>Performance Benchmarks</strong></a> ·
    <a href="https://prajindev.vercel.app/"><strong>Developer Portfolio</strong></a>
  </p>

  <!-- 3. Technology & CI Badges -->
  <p>
    <img src="https://img.shields.io/badge/React-18-0F172A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
    <img src="https://img.shields.io/badge/Vite-5-0F172A?style=flat-square&logo=vite&logoColor=646CFF" alt="Vite 5" />
    <img src="https://img.shields.io/badge/Node.js-20%2B-0F172A?style=flat-square&logo=node.js&logoColor=339933" alt="Node.js 20+" />
    <img src="https://img.shields.io/badge/Express-4-0F172A?style=flat-square&logo=express&logoColor=FFFFFF" alt="Express" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas-0F172A?style=flat-square&logo=mongodb&logoColor=47A248" alt="MongoDB Atlas" />
    <img src="https://img.shields.io/badge/Gemini-Embeddings-0F172A?style=flat-square&logo=googlegemini&logoColor=38BDF8" alt="Gemini Embeddings" />
    <img src="https://img.shields.io/badge/Groq-LLM_SSE-0F172A?style=flat-square&color=0F172A&labelColor=F55036" alt="Groq" />
    <img src="https://img.shields.io/badge/RAG-Node.js_Pipeline-0F172A?style=flat-square&color=22D3EE&labelColor=0F172A" alt="RAG" />
    <img src="https://img.shields.io/badge/Monaco-Editor-0F172A?style=flat-square&logo=visualstudiocode&logoColor=38BDF8" alt="Monaco Editor" />
    <img src="https://img.shields.io/badge/React_Flow-Graphs-0F172A?style=flat-square&color=8B5CF6&labelColor=0F172A" alt="React Flow" />
    <a href="https://github.com/Prajin2k/RepoDecode/actions/workflows/ci.yml">
      <img src="https://github.com/Prajin2k/RepoDecode/actions/workflows/ci.yml/badge.svg" alt="CI Status (pending first push)" />
    </a>
  </p>
</div>

---

<!-- 4. Engineering Highlights -->
## Engineering Highlights

| Optimization / Verification Area | Verified Result | Context & Methodology |
|---|---|---|
| **Initial JS Entry Bundle** | **-82.4%** (`204.46 KB` → `36.0 KB`) | Historical controlled Playwright + CDP measurement (`1440×900`, `1×` CPU, 5-run median) |
| **Homepage Total JS** | **-55.8%** (`693.47 KB` → `306.75 KB`) | Historical controlled Playwright + CDP measurement across commits `38e9501` & `0aa6edd` |
| **Measured LCP** | **-81.8%** (`5,768 ms` → `1,052 ms`) | Historical controlled 5-run median on production (`https://repodecode.vercel.app/`) |
| **Backend Automated Tests** | **46 / 46 passed** (7 suites) | Fresh local `node --test` execution (`startupResilience.test.js` + 6 core suites) |
| **Workflow Graph Scalability** | Benchmarked up to **120 nodes** | Historical deterministic `WorkflowDiagram` render (`320–352 ms`) with `onlyRenderVisibleElements` |
| **Cloud Architecture** | Free-tier deployment supported | Vercel, Render Free, MongoDB Atlas M0, Gemini & Groq (subject to provider quotas/cold starts) |

---

<!-- 5. Overview & Problem/Solution Matrix -->
## Overview

**RepoDecode** (*Decode. Understand. Build.*) is a full-stack AI codebase intelligence platform that helps developers and engineering teams explore unfamiliar repositories faster. Instead of manually tracing dozens of directories or pasting isolated snippets into generic chatbots, RepoDecode ingests an entire repository, chunks and embeds source files into MongoDB, and pairs semantic code retrieval with an interactive Monaco workspace and React Flow architecture visualization.

### Problem & Solution

| Engineering Challenge | How RepoDecode Addresses It |
|---|---|
| Onboarding onto unfamiliar repositories is slow | Imports public GitHub repos, `.zip` archives, or local folders into a unified workspace |
| Large directory trees are hard to navigate | Combines a searchable file tree, multi-tab Monaco Editor, and heuristic layer diagrams |
| Generic AI chatbots lack repository context | Grounds SSE-streamed answers in retrieved repository chunks with clickable file citations |
| Free-tier AI APIs enforce strict rate/daily limits | Implements quota-aware batch scheduling (`60` RPM / `850` RPD), `500`-entry LRU caching, and content-hash incremental indexing |
| Free-tier cloud backends experience cold starts | Coordinates backend `503` readiness guards with bounded `75s` frontend `/health/ready` polling |

> RepoDecode accelerates codebase exploration and analysis as an engineering companion—it does not replace direct source code review.

---

<!-- 6. Product Demonstration & Application Previews -->
## Product Demonstration & Application Previews

### Live Product Walkthroughs (Production Captures)

| Context-Aware AI Chat & File Citations | Interactive Workflow Architecture |
|---|---|
| ![RepoDecode Context-Aware AI Chat Demo](docs/demos/rag-chat-citations.gif) | ![RepoDecode Workflow Architecture Demo](docs/demos/workflow-exploration.gif) |

### Application Screenshots

| Repository Import & Dashboard | Interactive Architecture (`WorkflowDiagram`) |
|---|---|
| ![RepoDecode Repository Import](docs/screenshots/repo-import.png) | ![RepoDecode Workflow Architecture Diagram](docs/screenshots/workflow-diagram.png) |

| Code Workspace, Monaco Editor & AI Citations | Landing Page |
|---|---|
| ![RepoDecode Workspace and AI Chat](docs/screenshots/workspace-editor.png) | ![RepoDecode Landing Page](docs/screenshots/landing-page.png) |

<details>
<summary>Additional Views: Repository Dashboard, Authentication & Mobile Responsive (390×844)</summary>
<br />

| Repository Dashboard | Authentication (Login) |
|---|---|
| ![RepoDecode Dashboard](docs/screenshots/dashboard.png) | ![RepoDecode Login](docs/screenshots/auth-login.png) |

<p align="center">
  <img src="docs/screenshots/mobile-responsive.png" alt="RepoDecode Mobile Responsive View (390x844)" width="340" />
</p>
</details>

---

<!-- 7. Core Capabilities -->
## Core Capabilities

- **Multi-Source Repository Ingestion**:
  - **GitHub Import**: Public GitHub repository ingestion via REST + Raw API, prefiltered by `MAX_FILE_BYTES` with bounded download concurrency (`6`, up to `50` files).
  - **ZIP Archive Upload**: Multipart `.zip` upload (`adm-zip` + `multer`, max `10 MB` compressed / `25 MB` uncompressed / `1,000` entries) with path-traversal and archive-bomb protection.
  - **Local Folder Upload**: Normalized directory upload (`<= 100` files, `<= 512 KB`/file) filtering out `node_modules`, `.git`, build outputs, binaries, and sensitive files (`.env`, `.pem`, `.key`).
- **Cloud-Native Node.js RAG Pipeline**:
  - Language-aware overlapping code chunking (`1,000` chars / `150` overlap, max `500` chunks/repo) with deterministic `chunkId` and `contentHash`.
  - Quota-aware Gemini embedding scheduler (`gemini-embedding-001`, `768` dims) with `500`-entry LRU caching, incremental re-indexing, `EmbeddingQuota` daily tracking, and resumable checkpoints.
  - Bounded Node.js cosine similarity retrieval (or optional Atlas `$vectorSearch`), with automatic keyword fallback (`contextBuilder.js`) when indexing is incomplete or unavailable.
- **Interactive AI Code Workspace**:
  - Multi-tab **Monaco Editor** with syntax highlighting, wrap/font controls, persistent file saving (with incremental background re-indexing), and unsaved-changes navigation protection.
  - Streaming Server-Sent Events (**SSE**) AI chat (`MAX_CONCURRENT_AI_STREAMS=5`) with clickable source citations and specialized agent modes:
    - **UI Labels**: `Dev`, `Architect`, `Debug`, `Optimize`, `Generate`
    - **API `agentMode` Identifiers**: `developer`, `architect`, `debugger`, `optimizer`, `generator`
- **Interactive Workflow Visualization**:
  - Deterministic repository layer analysis (`Frontend`, `Backend`, `Database`, `AI / RAG Engine`) rendered via **React Flow** with zoom/pan controls and an on-demand MiniMap toggle.
- **Security, Isolation & Cold-Start Resilience**:
  - JWT Bearer auth (`30d`), `bcryptjs` password hashing, owner-only IDOR guards (`authorizeRepoOwner`), route-level rate limiters, `requireDbReady` HTTP `503` startup protection, and `75s` bounded frontend readiness polling.

---

<!-- 8. System Architecture -->
## System Architecture

```mermaid
flowchart TB
    User["Developer"] -->|"HTTPS"| Vercel["Vercel CDN — React 18 + Vite 5 SPA"]
    Vercel -->|"REST + SSE (Bearer JWT)"| Render["Render — Node.js 20+ Express API"]

    subgraph API["Backend Services (Express 4)"]
        Guard["JWT Protect + authorizeRepoOwner + requireDbReady"]
        Ingest["Ingestion (GitHub / ZIP / Folder) + FileSecurity"]
        RAG["Node.js RAG (Chunker, Scheduler, VectorStore)"]
        AI["Token-Budgeted Groq SSE Streaming"]
        WF["Deterministic Workflow Analyzer"]
    end

    Render --> API
    API -->|"Mongoose 9"| Atlas[("MongoDB Atlas\nUsers, Repos, Files,\nVectorChunks, Chats, Quotas")]
    Ingest -->|"REST + Raw"| GitHub["GitHub API"]
    RAG -->|"Embeddings"| Gemini["Google Gemini API"]
    AI -->|"Inference"| Groq["Groq Cloud LLM"]
```

For **Repository Ingestion**, **RAG Indexing & Query**, **Startup & Recovery**, **Database ER Diagram**, and **Security** diagrams, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

<!-- 9. Technical Engineering Article -->
## Technical Engineering Article

Read the engineering deep dive by **Prajin M** on DEV Community:

- **[How I Built RepoDecode: An AI-Powered Codebase Assistant Using RAG](https://dev.to/prajin2k/how-i-built-repodecode-an-ai-powered-codebase-assistant-using-rag-3ej1)** — Covers RepoDecode's full-stack architecture, cloud-native Node.js RAG pipeline, Gemini embeddings and Groq LLM integration, production debugging, and backend startup/cold-start reliability improvements.

---

<!-- 10. Technology Stack -->
## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, React Router 7, Bootstrap 5, Bootstrap Icons, Monaco Editor (`@monaco-editor/react`), React Flow (`reactflow`), `react-markdown` + `remark-gfm` |
| **Backend** | Node.js (20+), Express 4, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `adm-zip`, `express-rate-limit`, `cors` |
| **Database & Retrieval** | MongoDB Atlas, Mongoose 9, Node.js cosine similarity retrieval (with optional `$vectorSearch` mode) |
| **AI & Embeddings** | Google Gemini Embeddings (`gemini-embedding-001`, `768d`), Groq Cloud LLM (`openai/gpt-oss-20b`, `openai/gpt-oss-120b`), custom token-budget allocator |
| **Testing & CI** | Node.js built-in test runner (`node --test`), Playwright (headless Chromium), GitHub Actions CI |
| **Deployment** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

<!-- 11. Performance & Benchmarks -->
## Performance & Benchmarks

Historical controlled Playwright + CDP measurements on `https://repodecode.vercel.app/` (`1440×900`, `1×` CPU, 5-run medians across optimization commits `38e9501` and `0aa6edd`):

| Metric | Before | After (5-Run Median) | Improvement |
|---|---:|---:|---:|
| **Initial Entry JS (uncompressed)** | 204.46 KB | **36.0 KB** (`12.91 KB` gzip) | **-82.4%** |
| **Homepage Total JS (uncompressed)** | 693.47 KB | **306.75 KB** | **-55.8%** |
| **First Contentful Paint (FCP)** | 4,684 ms | **776 ms** | **-83.4%** |
| **Largest Contentful Paint (LCP)** | 5,768 ms | **1,052 ms** | **-81.8%** |
| **Total Blocking Time (TBT)** | 0 ms | **0 ms** | — |
| **Cumulative Layout Shift (CLS)** | 0.0154 | **0.0154** | — |
| **JS Heap Used** | 3.47 MB | **2.74 MB** | **-21.0%** |

Full benchmark tables—including 10, 45, and 120-node deterministic React Flow measurements (`320–352 ms`) and Render latency breakdowns—are documented in [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

---

<!-- 12. Project Structure -->
## Project Structure

```text
RepoDecode/
├── .github/workflows/   # GitHub Actions CI (backend tests + frontend production build)
├── backend/
│   ├── config/          # MongoDB connection (20s timeout, bounded retries) & env validation
│   ├── middleware/      # JWT protect, authorizeRepoOwner, rate limiters
│   ├── models/          # User, Repository, RepositoryFile, VectorChunk, ChatSession, EmbeddingQuota
│   ├── rag/             # Chunker, Gemini embedding client, quota scheduler, vector store, pipeline
│   ├── routes/          # /api/auth, /api/repositories, /api/chat
│   ├── services/        # Deterministic workflow, dependency, health, recommendation analyzers
│   ├── tests/           # 7 Node.js unit, security & startup resilience suites (46 tests)
│   ├── utils/           # File security, GitHub client, Groq AI service, token budget, workspace manager
│   └── server.js        # Express app, CORS allowlist, requireDbReady, health endpoints
├── frontend/
│   ├── public/          # Favicons, web manifest, og-image.png, robots.txt, sitemap.xml
│   ├── src/
│   │   ├── components/  # BrandLogo, Navbar, AuthLayout, ChatMessageContent, WorkflowDiagram
│   │   ├── config/      # API URL & 75s cold-start readiness polling wrapper
│   │   ├── context/     # AuthContext (JWT session state)
│   │   ├── pages/       # Home, Login, Register, Dashboard, Workspace
│   │   ├── App.jsx      # Lazy-loaded routes & route-aware SEO metadata
│   │   └── main.jsx     # React entry point
│   ├── index.html       # SEO meta tags, Open Graph, JSON-LD SoftwareApplication schema
│   ├── vercel.json      # SPA rewrites, static exclusions & private route noindex headers
│   └── vite.config.js   # Manual chunk splitting & dev API proxy
├── docs/
│   ├── assets/          # Official SVG logo, hero-banner.svg, github-social-preview.png
│   ├── screenshots/     # Real application UI screenshots
│   ├── ARCHITECTURE.md  # System, ingestion, RAG, startup, DB ER & security architecture
│   ├── API.md           # Complete REST & SSE streaming reference
│   └── PERFORMANCE.md   # Controlled benchmarks & optimization breakdown
├── DEPLOYMENT.md        # Free-tier deployment guide (Vercel, Render, Atlas M0, Groq, Gemini)
└── package.json         # Root monorepo helper scripts
```

---

<!-- 13. Getting Started -->
## Getting Started

### Prerequisites
- **Node.js** `>= 20.0.0` and **npm**
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Google Gemini API key** (embeddings) and **Groq API key** (LLM inference)

### Installation & Local Run

```powershell
git clone https://github.com/Prajin2k/RepoDecode.git
cd RepoDecode
npm run install-all
```

Create `backend/.env` from `backend/.env.example` (required: `MONGODB_URI`, `JWT_SECRET`, `GROQ_API_KEY`, `EMBEDDING_API_KEY`) and `frontend/.env` from `frontend/.env.example` (leave `VITE_API_URL` empty locally to use the Vite proxy).

```powershell
# Run both backend (port 5000) and frontend (port 3000) concurrently
npm run dev

# Or run separately:
npm run backend-dev
npm run frontend
```

<details>
<summary>Complete Environment Variables Reference</summary>

| Variable | Scope | Required | Description | Example |
|---|---|---|---|---|
| `PORT` | Backend | No | Express server port (default `5000`) | `5000` |
| `NODE_ENV` | Backend | No | Runtime environment | `development` |
| `MONGODB_URI` | Backend | Yes | MongoDB connection string | `mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/ai_codebase_assistant` |
| `JWT_SECRET` | Backend | Yes | Secret for signing JWT tokens | `replace-with-32-char-random-secret` |
| `FRONTEND_URL` | Backend | No | Primary allowed frontend origin for CORS | `http://localhost:3000` |
| `ALLOWED_ORIGINS` | Backend | No | Comma-separated additional CORS origins | `https://preview.example.com` |
| `GROQ_API_KEY` | Backend | Yes | Groq API key for LLM streaming | `gsk_your_groq_api_key` |
| `GROQ_MODEL` | Backend | No | Primary chat model | `openai/gpt-oss-20b` |
| `GROQ_CODE_MODEL` | Backend | No | Code-focused agent model | `openai/gpt-oss-120b` |
| `MAX_CONCURRENT_AI_STREAMS` | Backend | No | Max concurrent SSE streams (default `5`) | `5` |
| `EMBEDDING_PROVIDER` | Backend | No | Embedding provider (`gemini` or `jina`) | `gemini` |
| `EMBEDDING_API_KEY` | Backend | Yes | API key for Gemini/Jina embeddings | `your-google-ai-studio-api-key` |
| `EMBEDDING_MODEL` | Backend | No | Embedding model name | `gemini-embedding-001` |
| `EMBEDDING_DIMENSIONS` | Backend | No | Vector dimensions | `768` |
| `VECTOR_SEARCH_MODE` | Backend | No | `cosine` (Node.js) or `atlas` (`$vectorSearch`) | `cosine` |
| `GITHUB_TOKEN` | Backend | No | Optional PAT to raise public GitHub rate limit (60 → 5,000 req/hr) | `ghp_optional_token` |
| `VITE_API_URL` | Frontend | Prod | Backend API base URL for production builds | `https://your-backend.onrender.com` |

</details>

---

<!-- 14. API & Documentation -->
## API & Documentation

- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — System, ingestion, RAG indexing/query, startup recovery, DB ER diagram, and security architecture.
- **[docs/API.md](docs/API.md)** — REST endpoints, validation rules, rate limits, and `POST /api/chat/:repoId` SSE streaming contract.
- **[docs/PERFORMANCE.md](docs/PERFORMANCE.md)** — Controlled Playwright/CDP benchmarks and bundle/React Flow optimization breakdown.
- **[DEPLOYMENT.md](DEPLOYMENT.md)** — Step-by-step free-tier deployment guide for Vercel, Render, and MongoDB Atlas M0.

---

<!-- 15. Testing & Quality Assurance -->
## Testing & Quality Assurance

```powershell
# Backend unit, security & startup resilience tests (46 tests across 7 suites)
cd backend && npm test

# Frontend production build
cd ../frontend && npm run build
```

| Verification Type | Scope & Result |
|---|---|
| **Backend Unit & Mocked Tests** (`npm test`) | **46/46 passed** across 7 suites (`embeddingSchedulerAndIncremental`, `githubImport`, `production`, `rag`, `security`, `startupResilience`, `tokenBudgetAndGroq`). |
| **Frontend Production Build** (`npm run build`) | **Passed** (`vite build`). |
| **GitHub Actions CI** (`.github/workflows/ci.yml`) | Configured for `backend` `npm test` and `frontend` `npm run build` *(remote execution pending first push)*. |
| **Local Full-Stack E2E (Playwright)** | **Passed** (registration, logout + session clearing, protected-route redirects, login, ZIP upload, workspace, Monaco Editor, RAG `Indexing...`, AI chat, post-workspace logout). |
| **Deterministic Graph Benchmarks** | **Completed** (10, 45, and 120-node React Flow rendering & MiniMap toggle measurements). |
| **Production Smoke Tests** | **Passed** on `https://repodecode.vercel.app/` (registration, ZIP upload, workspace, Monaco Editor, AI Generate mode, AI chat, unsaved-changes guard, repo deletion, logout). *(GitHub import, folder upload, and workflow modal were verified locally/unit-tested rather than repeated in the automated smoke script.)* |

---

<!-- 16. Deployment & Known Limitations -->
## Deployment & Known Limitations

- **Frontend**: Deployed on [Vercel](https://repodecode.vercel.app/) with SPA rewrites and static asset exclusions.
- **Backend**: Deployed on Render (`https://codebase-assistant-z8jh.onrender.com/`).
- **Database & AI**: MongoDB Atlas M0, Google Gemini Embeddings, Groq Cloud LLM.

**Known Limitations**:
- **Render Free-Tier Cold Starts**: Requests after inactivity experience ~15–20+ second spin-up delays (mitigated in UI via `75s` bounded readiness polling).
- **Provider Quotas & Indexing Caps**: Indexing is bounded (`100` files max per repo, `500` chunks max, `60` RPM / `850` RPD Gemini scheduler caps). Unindexed repositories fall back to keyword retrieval.
- **Upload & File-Type Restrictions**: Binary files, lockfiles, sensitive files, and archives exceeding `10 MB` (`25 MB` uncompressed, `512 KB` per file) are excluded.
- **AI & Heuristic Outputs**: LLM explanations and deterministic workflow diagrams assist developer understanding and should be verified against source code.

---

<!-- 17. Developer Attribution -->
## Developer

Built by **Prajin M** — Software & AI Developer *(Independent Project)*

- **Portfolio**: [https://prajindev.vercel.app/](https://prajindev.vercel.app/)
- **GitHub**: [https://github.com/Prajin2k](https://github.com/Prajin2k)
- **LinkedIn**: [https://www.linkedin.com/in/prajin2k/](https://www.linkedin.com/in/prajin2k/)
