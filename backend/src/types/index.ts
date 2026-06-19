export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface GmailAccount {
  id: string;
  user_id: string;
  email: string;
  access_token: string;
  refresh_token: string;
  token_expiry: string; // ISO string
  history_id: string | null;
  created_at: string;
}

export interface Thread {
  id: string;
  gmail_thread_id: string;
  user_id: string;
  subject: string | null;
  created_at: string;
}

export interface Email {
  id: string;
  thread_id: string;
  gmail_message_id: string;
  user_id: string;
  sender: string;
  sender_email: string;
  recipient: string;
  subject: string | null;
  body: string | null;
  snippet: string | null;
  history_id: string;
  received_at: string; // ISO string
  labels: string[];
  created_at: string;
}

export interface EmailSummary {
  id: string;
  email_id: string;
  summary: string;
  created_at: string;
}

export interface ThreadSummary {
  id: string;
  thread_id: string;
  summary: string;
  created_at: string;
}

export interface EmailCategory {
  id: string;
  email_id: string;
  category: 'Newsletter' | 'Job' | 'Finance' | 'Notification' | 'Personal' | 'Work';
  confidence_score: number;
  created_at: string;
}

export interface EmailEmbedding {
  id: string;
  email_id: string;
  subject_vector: number[] | null;
  body_vector: number[] | null;
  summary_vector: number[] | null;
  created_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  title: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources: ChatCitationSource[];
  created_at: string;
}

export interface ChatCitationSource {
  email_id: string;
  subject: string;
  sender: string;
  date: string;
}

export interface SyncHistory {
  id: string;
  user_id: string;
  sync_type: 'initial' | 'incremental';
  status: 'success' | 'failed';
  error_message: string | null;
  history_id_synced: string | null;
  started_at: string;
  completed_at: string;
}
