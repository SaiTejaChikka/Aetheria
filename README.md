# Aetheria: AI-Powered Gmail Intelligence Platform

Aetheria is a production-quality MVP for an AI-powered Gmail management suite. It connects securely to Gmail via Google OAuth 2.0, syncs your mailbox, categorizes messages, summarizes individual emails and long threads, performs semantic search (RAG) with precise source citations, and clusters duplicate newsletter stories using vector embeddings.

---

## Technical Stack
- **Frontend**: React, Vite, TypeScript, TailwindCSS
- **Backend**: Node.js, Express, TypeScript
- **Database**: Supabase PostgreSQL, `pgvector` extension
- **AI Models**: Google Gemini (`gemini-1.5-flash` for summaries/chat, `text-embedding-004` for embeddings)
- **Deployment**: Vercel

---

## Core Features
1. **Google OAuth 2.0 Integration**: Secure consent screen and automatic credential refreshing.
2. **Gmail Sync Engine**: Initial sync (last 100 emails) and incremental sync (using history events) with automatic exponential backoff rate throttling.
3. **AI Email Summarization**: Key email summaries in 1-3 sentences.
4. **AI Thread Summarization**: Chronological thread consolidation with hierarchical chunking for long conversations.
5. **AI Categorization**: Zero-shot classification into one of six classes (`Newsletter`, `Job`, `Finance`, `Notification`, `Personal`, `Work`) with confidence logging.
6. **AI Compose & Thread Reply**: Prompt-based drafting. Replying automatically sets `In-Reply-To` and `References` headers for correct thread nesting.
7. **RAG Chat Agent**: Local semantic search over emails using `pgvector` and Gemini reranking. Cites sources in standard format and prevents hallucinations.
8. **Newsletter Deduplication**: Clusters duplicate news broadcasts sharing $\ge 0.90$ cosine similarity.

---

## Project Structure
```
gmail-intel-platform/
├── backend/
│   ├── src/
│   │   ├── ai/              # Gemini clients
│   │   ├── config/          # Configurations (db, google, testDb)
│   │   ├── controllers/     # Route request handlers
│   │   ├── middlewares/     # JWT authentication validator
│   │   ├── repositories/    # Database queries
│   │   ├── routes/          # API endpoints
│   │   ├── services/        # Sync, Summaries, Categorization, RAG, Composing
│   │   ├── utils/           # Exponential backoff helpers
│   │   └── index.ts         # Server listener
│   ├── tsconfig.json
│   ├── package.json
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── services/        # Axios API configurations
│   │   ├── views/           # Views (Login, OAuthCallback, Dashboard)
│   │   ├── App.tsx          # Router config
│   │   ├── index.css        # Tailwind and glassmorphism definitions
│   │   └── main.tsx
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── tsconfig.json
│   └── package.json
├── database.sql             # SQL DB migration scripts
├── Architecture.md          # Architecture docs
└── README.md                # System execution guide
```

---

## Setup & Running Locally

### Step 1: Database Migration
1. Go to your **Supabase Project Dashboard** (`https://feqdpsxyfbuxhzpdpgah.supabase.co`).
2. Navigate to the **SQL Editor** tab.
3. Paste and run the entire contents of [database.sql](file:///c:/Users/csait/OneDrive/Documents/Desktop/gmail-intel-platform/database.sql) to set up tables, indexes, vector extensions, and similarity matching RPC functions.

### Step 2: Configure Environment Variables
Inside `backend/`, copy the credentials into your `.env` file:
```
PORT=5000
JWT_SECRET=gmail-intel-platform-jwt-secret-key-2026
GOOGLE_PROJECT_ID=your-google-project-id
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
GEMINI_API_KEY=your-gemini-key
SUPABASE_URL=your-supabase-url
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

### Step 3: Run the Backend
```bash
cd backend
npm install
npm run dev
```
To test database connectivity:
```bash
npx ts-node src/config/testDb.ts
```

### Step 4: Run the Frontend
```bash
cd ../frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## REST API Documentation

### Auth
- `GET /api/auth/google/url` - Returns Google consent screen link.
- `GET /api/auth/google/callback` - Callback route that exchanges code for credentials and logs in the user.

### Mailbox & Sync
- `GET /api/gmail/sync` - Runs Gmail sync cycle.
- `GET /api/gmail/emails` - Paginated emails. Supports query filters `limit`, `offset`, `category`.
- `GET /api/gmail/threads` - Paginated thread indexes with thread summaries.
- `GET /api/gmail/emails/:id/summary` - Gets individual email summaries.
- `GET /api/gmail/threads/:id/summary` - Gets consolidated thread summaries.
- `GET /api/gmail/categories` - Returns count distribution of categories.
- `GET /api/gmail/newsletters/dedup` - Returns clustered newsletter stories grouped above similarity threshold.

### Composing & Thread Reply
- `POST /api/gmail/compose` - Generates a new subject/body draft from a prompt.
- `POST /api/gmail/reply-draft` - Generates a contextual reply based on thread history.
- `POST /api/gmail/send` - Dispatches composed messages.
- `POST /api/gmail/reply` - Dispatches nested thread replies with In-Reply-To headers.

### RAG Chat Agent
- `POST /api/chat/sessions` - Creates a new RAG chat session.
- `GET /api/chat/sessions` - Returns user sessions.
- `GET /api/chat/sessions/:id/messages` - Returns message log history.
- `POST /api/chat/query` - Queries RAG agent.

---

## Deployment to Vercel

Both frontend and backend are configured for Vercel deployment.

### 1. Deploy the Backend API
1. Create a `vercel.json` in the `/backend` directory:
```json
{
  "version": 2,
  "builds": [
    {
      "src": "src/index.ts",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "src/index.ts"
    }
  ]
}
```
2. Run `vercel` inside `backend/` and configure project environment variables corresponding to the `.env` settings.
3. Configure `GOOGLE_REDIRECT_URI` inside your Google Cloud Console to point to `<your-backend-vercel-url>/api/auth/google/callback`.

### 2. Deploy the Frontend Client
1. Set the `.env` API URL variables on the React client to point to your deployed backend Vercel URL.
2. Run `vercel` inside `frontend/` to host the React SPA.
