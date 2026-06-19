# Aetheria: AI-Powered Gmail Intelligence Platform - System Architecture

This document outlines the system architecture, data flow diagrams, and core pipelines of the **Aetheria** platform.

---

## 1. High-Level Architecture Overview

Aetheria uses a modular client-server monorepo architecture. The frontend React client communicates with the Express backend, which integrates with Supabase PostgreSQL (utilizing the `pgvector` extension for semantic searches) and Google Gemini (for all embeddings, summaries, classification, and RAG).

```mermaid
graph TD
    User([User's Browser]) -->|HTTP / React Router| Frontend[Vite React Client]
    Frontend -->|REST APIs + JWT Session| Backend[Express API Server]
    
    subgraph Backend Services
        Backend -->|Auth Service| GoogleOAuth[Google OAuth 2.0 API]
        Backend -->|Sync Engine| GmailAPI[Gmail REST API]
        Backend -->|Client Services| DB[(Supabase PostgreSQL + pgvector)]
        Backend -->|AI Pipeline| Gemini[Google Gemini AI Engine]
    end
    
    subgraph Data Stores
        DB -->|Users & Accounts| tbl_users[users & gmail_accounts]
        DB -->|Mailbox Store| tbl_mails[threads & emails]
        DB -->|AI Storage| tbl_ai[summaries, categories & embeddings]
        DB -->|Chat History| tbl_chat[chat_sessions & chat_messages]
    end
```

---

## 2. Core Operational Flows

### A. Authentication & Integration Pipeline
1. User clicks **Connect Gmail Account** on the frontend, requesting redirects.
2. Backend generates a Google consent URL containing offline scopes (for `refresh_token`).
3. User logs in, approves Gmail scopes, and Google redirects to the callback endpoint.
4. Backend exchanges the auth code for access/refresh tokens.
5. Queries Google profile API for user email, registers/retrieves the user in the database, and upserts credentials in `gmail_accounts`.
6. Issues a JWT session token and redirects back to the React client (`/oauth-callback`).

---

### B. Sync & AI Enrichment Engine
Gmail syncing runs on a dedicated service that manages initial and incremental imports with rate-limiting throttling.

```mermaid
sequenceDiagram
    participant B as Backend Sync
    participant G as Gmail API
    participant D as Supabase DB
    participant AI as Gemini API

    B->>D: Check startHistoryId
    alt Initial Sync (No historyId)
        B->>G: Fetch last 100 emails (list messages)
        G-->>B: Message list response
    else Incremental Sync (historyId exists)
        B->>G: list history logs (since startHistoryId)
        alt History Expired (HTTP 400)
            B->>G: Fallback: Fetch last 100 emails
        end
        G-->>B: History events list
    end

    loop For each unsynced email
        B->>G: Get Message details (raw mime parse)
        G-->>B: Full message json (body & headers)
        B->>D: Find or create Thread & insert Email
        
        par AI Categorization
            B->>AI: Classify email (Gemini)
            AI-->>B: Category + Confidence
            B->>D: Save to email_categories
        and AI Summarization
            B->>AI: Summarize email (Gemini)
            AI-->>B: Email Summary Text
            B->>D: Save to email_summaries
        and Embeddings Generation
            B->>AI: Generate text embeddings (text-embedding-004)
            AI-->>B: 768-dim Vectors (Subject, Body, Summary)
            B->>D: Save to email_embeddings
        end
    end
```

---

## 3. Advanced AI Implementations

### A. RAG Chat Pipeline
The search agent evaluates user prompts without web connectivity:
1. **Query Embedding**: Converts query to a 768-dim vector using `text-embedding-004`.
2. **Vector Retrieval**: Runs `match_emails` custom Postgres RPC (cosine similarity search) to retrieve the top 10 matches.
3. **LLM Reranking**: Feeds candidates to Gemini 1.5 Flash to filter only relevant emails, preventing noise.
4. **Answer Synthesis**: Synthesizes the final answer using *only* relevant emails. If none are relevant, returns the fallback: *"I could not find this information in your email history."*
5. **Citations**: appends source links indicating Sender, Subject, and Date of each supporting email.

---

### B. Newsletter Deduplication
Identifies duplicate news broadcasts by comparing summary vectors:
1. Performs `find_duplicate_newsletters` SQL RPC to find pairs of newsletter emails with a cosine similarity threshold $\ge 0.90$.
2. Performs a Disjoint-Set Union (DSU) clustering algorithm in the backend.
3. Groups duplicate records, displaying the representative story (summary of the newest post), publish dates, and all contributing source links.
