-- Enable the pgvector extension to store and search vector embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Gmail Accounts (OAuth state)
CREATE TABLE IF NOT EXISTS gmail_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expiry TIMESTAMP WITH TIME ZONE NOT NULL,
    history_id BIGINT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, email)
);

-- Email Threads
CREATE TABLE IF NOT EXISTS threads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    gmail_thread_id TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    subject TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Emails table
CREATE TABLE IF NOT EXISTS emails (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID REFERENCES threads(id) ON DELETE CASCADE,
    gmail_message_id TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    sender TEXT NOT NULL,
    sender_email TEXT NOT NULL,
    recipient TEXT NOT NULL,
    subject TEXT,
    body TEXT,
    snippet TEXT,
    history_id BIGINT NOT NULL,
    received_at TIMESTAMP WITH TIME ZONE NOT NULL,
    labels TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Email Summaries (One-to-One with emails)
CREATE TABLE IF NOT EXISTS email_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email_id UUID REFERENCES emails(id) ON DELETE CASCADE UNIQUE,
    summary TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Thread Summaries (One-to-One with threads)
CREATE TABLE IF NOT EXISTS thread_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    thread_id UUID REFERENCES threads(id) ON DELETE CASCADE UNIQUE,
    summary TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Email Categories (One-to-One with emails)
CREATE TABLE IF NOT EXISTS email_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email_id UUID REFERENCES emails(id) ON DELETE CASCADE UNIQUE,
    category TEXT NOT NULL CHECK (category IN ('Newsletter', 'Job', 'Finance', 'Notification', 'Personal', 'Work')),
    confidence_score DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Email Vector Embeddings (One-to-One with emails)
-- Using 768 dimensions for Gemini API's text-embedding-004 model
CREATE TABLE IF NOT EXISTS email_embeddings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email_id UUID REFERENCES emails(id) ON DELETE CASCADE UNIQUE,
    subject_vector vector(768),
    body_vector vector(768),
    summary_vector vector(768),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Chat Sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Chat Messages with Citations
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    sources JSONB DEFAULT '[]'::jsonb, -- Array of {email_id, subject, sender, date}
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Sync History Log
CREATE TABLE IF NOT EXISTS sync_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    sync_type TEXT NOT NULL CHECK (sync_type IN ('initial', 'incremental')),
    status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
    error_message TEXT,
    history_id_synced BIGINT,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Indices for rapid queries
CREATE INDEX IF NOT EXISTS idx_emails_gmail_message_id ON emails(gmail_message_id);
CREATE INDEX IF NOT EXISTS idx_emails_sender_email ON emails(sender_email);
CREATE INDEX IF NOT EXISTS idx_emails_received_at ON emails(received_at);
CREATE INDEX IF NOT EXISTS idx_threads_gmail_thread_id ON threads(gmail_thread_id);

-- Custom PostgreSQL function for RAG Vector Similarity Search
CREATE OR REPLACE FUNCTION match_emails (
  query_embedding vector(768),
  match_threshold float,
  match_count int,
  p_user_id uuid
)
RETURNS TABLE (
  email_id uuid,
  subject text,
  body text,
  sender text,
  sender_email text,
  received_at timestamptz,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    e.id AS email_id,
    e.subject,
    e.body,
    e.sender,
    e.sender_email,
    e.received_at,
    1 - (ee.body_vector <=> query_embedding) AS similarity
  FROM email_embeddings ee
  JOIN emails e ON ee.email_id = e.id
  WHERE e.user_id = p_user_id
    AND 1 - (ee.body_vector <=> query_embedding) > match_threshold
  ORDER BY ee.body_vector <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Custom PostgreSQL function to find duplicate newsletters by comparing summaries
CREATE OR REPLACE FUNCTION find_duplicate_newsletters(
  p_user_id uuid, 
  threshold float
)
RETURNS TABLE (
  email_id_1 uuid,
  email_id_2 uuid,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e1.id as email_id_1,
    e2.id as email_id_2,
    1 - (emb1.summary_vector <=> emb2.summary_vector) as similarity
  FROM emails e1
  JOIN email_embeddings emb1 ON e1.id = emb1.email_id
  JOIN email_categories cat1 ON e1.id = cat1.email_id
  JOIN emails e2 ON e1.user_id = e2.user_id AND e1.id < e2.id
  JOIN email_embeddings emb2 ON e2.id = emb2.email_id
  JOIN email_categories cat2 ON e2.id = cat2.email_id
  WHERE e1.user_id = p_user_id
    AND cat1.category = 'Newsletter'
    AND cat2.category = 'Newsletter'
    AND 1 - (emb1.summary_vector <=> emb2.summary_vector) >= threshold
  ORDER BY similarity DESC;
END;
$$;
