import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor to attach JWT token to every request
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export const api = {
  // Sync
  syncGmail: () => apiClient.get('/gmail/sync'),
  backfillEmails: () => apiClient.post('/gmail/backfill'),
  
  // Retrieval
  getEmails: (limit = 50, offset = 0, category?: string, threadId?: string) => {
    const params = new URLSearchParams();
    params.append('limit', limit.toString());
    params.append('offset', offset.toString());
    if (category) params.append('category', category);
    if (threadId) params.append('threadId', threadId);
    return apiClient.get(`/gmail/emails?${params.toString()}`);
  },
  
  getThreads: (limit = 20, offset = 0) => 
    apiClient.get(`/gmail/threads?limit=${limit}&offset=${offset}`),
  
  // Summaries
  getEmailSummary: (emailId: string) => apiClient.get(`/gmail/emails/${emailId}/summary`),
  getThreadSummary: (threadId: string) => apiClient.get(`/gmail/threads/${threadId}/summary`),
  
  // Categories
  getCategories: () => apiClient.get('/gmail/categories'),
  
  // Compose & Send
  generateCompose: (prompt: string) => apiClient.post('/gmail/compose', { prompt }),
  sendEmail: (to: string, subject: string, body: string) => 
    apiClient.post('/gmail/send', { to, subject, body }),
  
  // Reply
  generateReplyDraft: (threadId: string, instruction: string) => 
    apiClient.post('/gmail/reply-draft', { threadId, instruction }),
  sendReply: (threadId: string, body: string) => 
    apiClient.post('/gmail/reply', { threadId, body }),
  
  // Chat / RAG
  getChatSessions: () => apiClient.get('/chat/sessions'),
  createChatSession: (title?: string) => apiClient.post('/chat/sessions', { title }),
  getChatMessages: (sessionId: string) => apiClient.get(`/chat/sessions/${sessionId}/messages`),
  queryChatAgent: (query: string, sessionId?: string) => 
    apiClient.post('/chat/query', { query, sessionId }),
  
  // Newsletter Deduplication
  getDeduplicatedNewsletters: () => apiClient.get('/gmail/newsletters/dedup')
};
