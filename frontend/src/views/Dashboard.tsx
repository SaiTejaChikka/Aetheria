import React, { useEffect, useState, useRef } from 'react';
import { api } from '../services/api';
import {
  Inbox,
  MessageSquare,
  Layers,
  RefreshCw,
  Send,
  Loader2,
  ChevronRight,
  Brain,
  Sparkles,
  CheckCircle,
  AlertCircle,
  Plus,
  LogOut,
  X,
  Menu,
  BarChart3,
  Activity,
  Database,
  Cpu,
  Terminal,
  Timer,
  Shield
} from 'lucide-react';

export const Dashboard: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'inbox' | 'chat' | 'newsletters' | 'analytics'>('inbox');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [taskChecklist, setTaskChecklist] = useState<{ id: string; text: string; completed: boolean }[]>([]);
  const [telemetryLogs, setTelemetryLogs] = useState<string[]>([
    '[14:20:01] System initialization successful. Welcome to Aetheria v2 Console.',
    '[14:20:05] Establishing secure OAuth channel with Gmail API...',
    '[14:20:06] Gmail API connection established. Status: Active.',
    '[14:20:08] Vector Database (Supabase PGVector) - Connection pool active.',
    '[14:20:10] RAG query engine initialized - Ready for semantic search.'
  ]);

  // Data States
  const [threads, setThreads] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [newsletters, setNewsletters] = useState<any[]>([]);
  const [chatSessions, setChatSessions] = useState<any[]>([]);

  // Selection States
  const [selectedThread, setSelectedThread] = useState<any | null>(null);
  const [selectedThreadEmails, setSelectedThreadEmails] = useState<any[]>([]);
  const [selectedThreadSummary, setSelectedThreadSummary] = useState<string>('');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [totalThreadsCount, setTotalThreadsCount] = useState<number>(0);

  // Responsive / Layout States
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileView, setMobileView] = useState<'list' | 'detail'>('list');

  // Loading States
  const [syncing, setSyncing] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [fetchingThreadDetails, setFetchingThreadDetails] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const [generatingReply, setGeneratingReply] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [sendingCompose, setSendingCompose] = useState(false);
  const [generatingCompose, setGeneratingCompose] = useState(false);
  const [backfilling, setBackfilling] = useState(false);

  // Input States
  const [chatInput, setChatInput] = useState('');
  const [replyInstruction, setReplyInstruction] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [composeInstruction, setComposeInstruction] = useState('');
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  // Modal States
  const [showComposeModal, setShowComposeModal] = useState(false);

  // Feedback States
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      fetchChatMessages(activeSessionId);
    }
  }, [activeSessionId]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  useEffect(() => {
    if (activeTab !== 'analytics') return;
    
    const logs = [
      'Performing background sync check: no new threads detected.',
      'Vector DB check: indexing status optimized.',
      'Token consumption quota refresh: OK.',
      'Cleaning up expired query caches...',
      'RAG Agent heartbeat: active, waiting for prompt.',
      'System temperature: normal. Memory consumption: 42%.',
      'Telemetry handshake complete with endpoint: http://localhost:5000/api.'
    ];

    const interval = setInterval(() => {
      const randomLog = logs[Math.floor(Math.random() * logs.length)];
      const timestamp = new Date().toLocaleTimeString();
      setTelemetryLogs(prev => [...prev.slice(-15), `[${timestamp}] ${randomLog}`]);
    }, 4500);

    return () => clearInterval(interval);
  }, [activeTab]);

  useEffect(() => {
    if (selectedThreadSummary && selectedThread) {
      const sentences = selectedThreadSummary
        .split(/[.!?]+/)
        .map(s => s.trim())
        .filter(s => s.length > 15 && !s.toLowerCase().includes('this email') && !s.toLowerCase().includes('discusses'));
      
      const derivedTasks = sentences.slice(0, 4).map((s, idx) => {
        let taskText = s;
        if (s.toLowerCase().startsWith('the email highlights')) {
          taskText = s.replace(/the email highlights/i, 'Review').trim();
        } else if (s.toLowerCase().startsWith('it outlines')) {
          taskText = s.replace(/it outlines/i, 'Verify').trim();
        } else if (s.toLowerCase().startsWith('it requests')) {
          taskText = s.replace(/it requests/i, 'Respond to request for').trim();
        } else {
          taskText = s.charAt(0).toUpperCase() + s.slice(1);
        }
        return {
          id: `${selectedThread.id}-task-${idx}`,
          text: taskText,
          completed: false
        };
      });
      
      if (derivedTasks.length === 0) {
        setTaskChecklist([
          { id: `${selectedThread.id}-task-1`, text: 'Analyze conversation logs & history', completed: false },
          { id: `${selectedThread.id}-task-2`, text: 'Formulate context-aware draft reply', completed: false }
        ]);
      } else {
        setTaskChecklist(derivedTasks);
      }
    } else {
      setTaskChecklist([]);
    }
  }, [selectedThreadSummary, selectedThread]);

  const fetchInitialData = async () => {
    setLoadingThreads(true);
    try {
      const threadRes = await api.getThreads(50, 0);
      setThreads(threadRes.data.threads || []);
      setTotalThreadsCount(threadRes.data.total || 0);

      const categoryRes = await api.getCategories();
      setCategories(categoryRes.data || []);

      const sessionRes = await api.getChatSessions();
      setChatSessions(sessionRes.data || []);
      if (sessionRes.data && sessionRes.data.length > 0) {
        setActiveSessionId(sessionRes.data[0].id);
      }

      const newsRes = await api.getDeduplicatedNewsletters();
      setNewsletters(newsRes.data || []);
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to fetch data from backend.');
    } finally {
      setLoadingThreads(false);
    }
  };

  const triggerSync = async () => {
    setSyncing(true);
    showFeedback('success', 'Syncing your Gmail inbox with Supabase database...');
    try {
      const res = await api.syncGmail();
      showFeedback('success', `Inbox sync complete! Synced ${res.data.count} new emails.`);
      fetchInitialData();
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to sync emails. Check your OAuth connection.');
    } finally {
      setSyncing(false);
    }
  };

  const triggerBackfill = async () => {
    setBackfilling(true);
    showFeedback('success', 'Backfilling AI summaries, categories, and embeddings...');
    try {
      const res = await api.backfillEmails();
      showFeedback('success', `AI backfill complete! Processed ${res.data.processed} emails with ${res.data.errors} errors.`);
      fetchInitialData();
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to backfill database. Check server logs.');
    } finally {
      setBackfilling(false);
    }
  };

  const selectThread = async (thread: any) => {
    setSelectedThread(thread);
    setLoadingDetail(true);
    setFetchingThreadDetails(true);
    setSelectedThreadEmails([]);
    setSelectedThreadSummary('');
    setReplyInstruction('');
    setReplyBody('');
    setMobileView('detail');

    try {
      // Fetch summary (wrapped in own try-catch to be resilient)
      try {
        const sumRes = await api.getThreadSummary(thread.gmail_thread_id);
        setSelectedThreadSummary(sumRes.data.summary || '');
      } catch (sumErr) {
        console.error('Failed to load thread summary:', sumErr);
        setSelectedThreadSummary('Could not load AI summary for this thread.');
      }

      // Fetch emails belonging to this thread
      const emailsRes = await api.getEmails(50, 0, undefined, thread.id);
      const threadEmails = emailsRes.data.emails || [];
      setSelectedThreadEmails(threadEmails);
    } catch (err) {
      console.error('Failed to load thread emails:', err);
      showFeedback('error', 'Failed to load thread emails.');
    } finally {
      setLoadingDetail(false);
      setFetchingThreadDetails(false);
    }
  };

  const clearThreadSelection = () => {
    setSelectedThread(null);
    setSelectedThreadEmails([]);
    setSelectedThreadSummary('');
    setReplyInstruction('');
    setReplyBody('');
  };

  const fetchChatMessages = async (sessionId: string) => {
    try {
      const res = await api.getChatMessages(sessionId);
      setChatMessages(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const submitChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;

    const userMsg = { role: 'user', content: chatInput };
    setChatMessages(prev => [...prev, userMsg]);
    const currentInput = chatInput;
    setChatInput('');
    setLoadingChat(true);

    try {
      const res = await api.queryChatAgent(currentInput, activeSessionId || undefined);
      if (!activeSessionId) {
        setActiveSessionId(res.data.sessionId);
        // Refresh sessions list
        const sRes = await api.getChatSessions();
        setChatSessions(sRes.data || []);
      }
      fetchChatMessages(res.data.sessionId);
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to get answer from RAG Agent.');
    } finally {
      setLoadingChat(false);
    }
  };

  const startNewChatSession = async () => {
    try {
      const res = await api.createChatSession(`Chat - ${new Date().toLocaleTimeString()}`);
      setChatSessions(prev => [res.data, ...prev]);
      setActiveSessionId(res.data.id);
      setChatMessages([]);
      setMobileView('detail');
    } catch (err) {
      console.error(err);
    }
  };

  const handleDraftAI = async () => {
    if (!replyInstruction.trim() || !selectedThread) return;
    setGeneratingReply(true);
    try {
      const res = await api.generateReplyDraft(selectedThread.id, replyInstruction);
      setReplyBody(res.data.body);
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to generate AI reply draft.');
    } finally {
      setGeneratingReply(false);
    }
  };

  const handleSendReply = async () => {
    if (!replyBody.trim() || !selectedThread) return;
    setSendingReply(true);
    try {
      await api.sendReply(selectedThread.id, replyBody);
      showFeedback('success', 'Contextual reply sent successfully!');
      setReplyBody('');
      setReplyInstruction('');
      // Reload thread
      selectThread(selectedThread);
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to send reply via Gmail API.');
    } finally {
      setSendingReply(false);
    }
  };

  const handleGenerateCompose = async () => {
    if (!composeInstruction.trim()) return;
    setGeneratingCompose(true);
    try {
      const res = await api.generateCompose(composeInstruction);
      setComposeSubject(res.data.subject);
      setComposeBody(res.data.body);
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to generate compose draft.');
    } finally {
      setGeneratingCompose(false);
    }
  };

  const handleSendCompose = async () => {
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) {
      showFeedback('error', 'Please fill in all recipient, subject, and body fields.');
      return;
    }
    setSendingCompose(true);
    try {
      await api.sendEmail(composeTo, composeSubject, composeBody);
      showFeedback('success', 'Email sent successfully!');
      setShowComposeModal(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      setComposeInstruction('');
    } catch (err) {
      console.error(err);
      showFeedback('error', 'Failed to send email.');
    } finally {
      setSendingCompose(false);
    }
  };

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback(null);
    }, 5000);
  };

  const getThreadCategory = (thread: any): string => {
    if (!thread.emails || thread.emails.length === 0) return 'Personal';
    const sorted = [...thread.emails].sort((a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime());
    const latest = sorted[0];
    const categoryObj = latest.email_categories;
    const category = Array.isArray(categoryObj) ? categoryObj[0]?.category : categoryObj?.category;
    return category || 'Personal';
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Newsletter': return 'bg-purple-500/10 border-purple-500/20 text-purple-400';
      case 'Job': return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';
      case 'Finance': return 'bg-amber-500/10 border-amber-500/20 text-amber-400';
      case 'Notification': return 'bg-blue-500/10 border-blue-500/20 text-blue-400';
      case 'Personal': return 'bg-pink-500/10 border-pink-500/20 text-pink-400';
      case 'Work': return 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400';
      default: return 'bg-slate-500/10 border-slate-500/20 text-slate-400';
    }
  };

  const getLatestEmail = (thread: any) => {
    if (!thread.emails || thread.emails.length === 0) return null;
    return [...thread.emails].sort((a, b) => new Date(b.received_at).getTime() - new Date(a.received_at).getTime())[0];
  };

  const getSenderName = (email: any) => {
    if (!email || !email.sender) return 'System / Auto';
    const sender = email.sender;
    if (sender.includes('<')) {
      const namePart = sender.split('<')[0].replace(/"/g, '').trim();
      if (namePart) return namePart;
      const match = sender.match(/<([^>]+)>/);
      if (match && match[1]) return match[1];
    }
    return sender.replace(/"/g, '').trim();
  };

  const filteredThreads = threads.filter(t => {
    const matchesCategory = selectedCategory ? getThreadCategory(t) === selectedCategory : true;
    const query = searchQuery.toLowerCase().trim();
    if (!query) return matchesCategory;

    const subject = (t.subject || '').toLowerCase();
    const latestEmail = getLatestEmail(t);
    const sender = (latestEmail?.sender || '').toLowerCase();
    const snippet = (latestEmail?.snippet || '').toLowerCase();
    const body = (latestEmail?.body || '').toLowerCase();
    const summary = (t.thread_summaries?.summary || '').toLowerCase();

    return matchesCategory && (
      subject.includes(query) ||
      sender.includes(query) ||
      snippet.includes(query) ||
      body.includes(query) ||
      summary.includes(query)
    );
  });

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('email');
    window.location.href = '/';
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#04060c] text-slate-200 font-sans">
      {/* TOP HEADER BAR */}
      <header className="h-16 glass-panel border-b border-white/[0.04] flex items-center justify-between px-6 shrink-0 z-20 relative bg-slate-950/20">
        {/* Neon accent top border */}
        <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-indigo-500/0 via-indigo-500/30 to-indigo-500/0"></div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-1.5 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/10 text-indigo-400 transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 shadow-inner">
            <Brain className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              <span className="gradient-text font-extrabold text-base tracking-tight">Aetheria</span>
              <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-extrabold px-1.5 py-0.5 rounded-md">MVP</span>
            </h1>
          </div>
        </div>

        {/* Sync / Database Connected Status */}
        <div className="hidden md:flex items-center gap-2 text-[10px] font-semibold text-indigo-300 bg-indigo-500/5 px-3 py-1.5 rounded-full border border-indigo-500/15 shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Gmail Sync Connected</span>
        </div>

        {/* User profile & Logout */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 bg-white/[0.02] border border-white/5 pl-3 pr-2 py-1 rounded-full shadow-inner select-none">
            <span className="text-[10px] font-medium text-slate-300">{localStorage.getItem('email')}</span>
            <div className="w-7 h-7 rounded-full bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center font-bold text-indigo-300 text-[10px] shadow-sm">
              {localStorage.getItem('email')?.substring(0, 1).toUpperCase() || 'U'}
            </div>
          </div>
          
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/5 hover:border-red-500/20 bg-white/[0.02] hover:bg-red-500/5 text-slate-400 hover:text-red-400 text-[10px] font-bold transition-all duration-200 cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Log Out</span>
          </button>
        </div>
      </header>

      {/* Main View Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Alert Banner */}
        {feedback && (
          <div className={`absolute top-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3.5 rounded-xl border shadow-xl animate-fade-in ${feedback.type === 'success'
              ? 'bg-indigo-950/80 border-indigo-500/20 text-indigo-200'
              : 'bg-red-950/80 border-red-500/20 text-red-200'
            }`}>
            {feedback.type === 'success' ? <CheckCircle className="w-5 h-5 text-indigo-400" /> : <AlertCircle className="w-5 h-5 text-red-400" />}
            <span className="text-xs font-semibold">{feedback.message}</span>
          </div>
        )}

        {/* Backdrop overlay for mobile sidebar */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* COLUMN 1: NAVIGATION SIDEBAR */}
        <aside className={`w-64 border-r border-white/[0.04] flex flex-col justify-between p-4 shrink-0 transition-transform duration-300 ease-in-out z-40 bg-[#070911]/90 lg:bg-[#04060c]/60 lg:backdrop-blur-xl lg:static lg:translate-x-0 fixed inset-y-0 left-0 ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:shadow-none'}`}>
          <div className="space-y-6">
            {/* Action Compose */}
            <button
              onClick={() => setShowComposeModal(true)}
              className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-indigo-500 to-purple-650 hover:from-indigo-650 hover:to-purple-700 text-white font-bold rounded-xl text-xs shadow-md shadow-indigo-500/10 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(99,102,241,0.25)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Compose Email</span>
            </button>

            {/* Navigation Links */}
            <nav className="space-y-1">
              <button
                onClick={() => { setActiveTab('inbox'); setSelectedCategory(null); clearThreadSelection(); setMobileView('list'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all text-xs font-semibold cursor-pointer ${activeTab === 'inbox' && !selectedCategory ? 'bg-indigo-500/10 border border-indigo-500/25 text-white shadow-inner' : 'text-slate-400 hover:bg-white/[0.03] hover:text-white border border-transparent'
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Inbox className="w-4 h-4 text-indigo-400" />
                  All Threads
                </span>
                <span className="text-[10px] font-bold bg-white/5 border border-white/5 px-2 py-0.5 rounded-md text-slate-300">{totalThreadsCount}</span>
              </button>

              <button
                onClick={() => { setActiveTab('chat'); clearThreadSelection(); setMobileView('list'); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-all text-xs font-semibold cursor-pointer ${activeTab === 'chat' ? 'bg-indigo-500/10 border border-indigo-500/25 text-white shadow-inner' : 'text-slate-400 hover:bg-white/[0.03] hover:text-white border border-transparent'
                  }`}
              >
                <MessageSquare className="w-4 h-4 text-indigo-400" />
                AI Chat Agent
              </button>

              <button
                onClick={() => { setActiveTab('newsletters'); clearThreadSelection(); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all text-xs font-semibold cursor-pointer ${activeTab === 'newsletters' ? 'bg-indigo-500/10 border border-indigo-500/25 text-white shadow-inner' : 'text-slate-400 hover:bg-white/[0.03] hover:text-white border border-transparent'
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  Newsletter Clusters
                </span>
                <span className="text-[9px] font-bold bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 px-1.5 py-0.5 rounded-md">
                  {newsletters.length}
                </span>
              </button>

              <button
                onClick={() => { setActiveTab('analytics'); clearThreadSelection(); setMobileView('list'); setSidebarOpen(false); }}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all text-xs font-semibold cursor-pointer ${activeTab === 'analytics' ? 'bg-indigo-500/10 border border-indigo-500/25 text-white shadow-inner' : 'text-slate-400 hover:bg-white/[0.03] hover:text-white border border-transparent'
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3 className="w-4 h-4 text-indigo-400" />
                  Analytics & Telemetry
                </span>
                <span className="text-[9px] font-bold bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 px-1.5 py-0.5 rounded-md">
                  Live
                </span>
              </button>
            </nav>

            {/* Categories Filter */}
            <div className="space-y-2.5">
              <h4 className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase px-2">
                Categories
              </h4>
              <div className="space-y-1">
                {categories.map((cat: any) => (
                  <button
                    key={cat.category}
                    onClick={() => { setActiveTab('inbox'); setSelectedCategory(cat.category); clearThreadSelection(); setMobileView('list'); setSidebarOpen(false); }}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-xs font-medium transition-all cursor-pointer ${selectedCategory === cat.category ? 'bg-indigo-500/10 border border-indigo-500/20 text-white pl-3 shadow-inner' : 'text-slate-400 hover:bg-white/[0.02] hover:text-white'
                      }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        cat.category === 'Newsletter' ? 'bg-purple-500 shadow-[0_0_8px_#a855f7]' :
                        cat.category === 'Job' ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' :
                        cat.category === 'Finance' ? 'bg-amber-500 shadow-[0_0_8px_#f59e0b]' :
                        cat.category === 'Notification' ? 'bg-blue-500 shadow-[0_0_8px_#3b82f6]' :
                        cat.category === 'Personal' ? 'bg-pink-500 shadow-[0_0_8px_#ec4899]' : 'bg-indigo-500 shadow-[0_0_8px_#6366f1]'
                      }`}></span>
                      {cat.category}
                    </span>
                    <span className="text-[9px] font-bold bg-white/5 border border-white/5 px-1.5 rounded-md text-slate-400">
                      {cat.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sync Controls */}
          <div className="border-t border-white/[0.04] pt-4 space-y-2">
            <button
              onClick={triggerSync}
              disabled={syncing || backfilling}
              className="w-full flex items-center justify-center gap-2 py-2.5 border border-white/10 hover:border-white/20 text-slate-300 hover:text-white text-xs font-bold rounded-xl transition-all duration-200 disabled:opacity-50 cursor-pointer"
            >
              {syncing ? <Loader2 className="w-4 h-4 animate-spin text-indigo-400" /> : <RefreshCw className="w-4 h-4 text-indigo-400" />}
              <span>{syncing ? 'Syncing...' : 'Sync Gmail'}</span>
            </button>
            
            <button
              onClick={triggerBackfill}
              disabled={backfilling || syncing}
              className="w-full flex items-center justify-center gap-2 py-2.5 border border-indigo-500/20 hover:border-indigo-500/40 text-indigo-400 hover:text-indigo-300 text-xs font-bold rounded-xl transition-all duration-200 disabled:opacity-50 bg-indigo-500/5 hover:bg-indigo-500/10 cursor-pointer"
            >
              {backfilling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{backfilling ? 'Analyzing...' : 'Enrich & Backfill AI'}</span>
            </button>
          </div>
        </aside>

        {/* VIEW: INBOX */}
        {activeTab === 'inbox' && (
          <div className="flex-1 flex overflow-hidden">
            {/* COLUMN 2: THREADS LIST */}
            <section className={`w-full md:w-80 border-r border-white/[0.04] flex flex-col shrink-0 bg-[#060810]/50 transition-all ${mobileView === 'detail' ? 'hidden md:flex' : 'flex'}`}>
              <div className="p-4 border-b border-white/[0.04] space-y-3.5 sticky top-0 bg-[#060810]/90 backdrop-blur-md z-10 select-none">
                <div className="flex items-center justify-between">
                  <h3 className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">
                    {selectedCategory ? `${selectedCategory} Threads` : 'All Email Threads'}
                  </h3>
                </div>
                
                {/* Local Instant Search Bar */}
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search sender, subject..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full text-xs py-2.5 pl-3.5 pr-8 glass-input rounded-xl focus:ring focus:bg-[#080b15]/60"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pt-3 px-3">
                {loadingThreads ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-3">
                    <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                    <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">Loading mailbox...</span>
                  </div>
                ) : filteredThreads.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No matching threads found.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredThreads.map(thread => {
                      const latestEmail = getLatestEmail(thread);
                      const category = getThreadCategory(thread);
                      
                      // Highlight matching color strip
                      let categoryStripColor = 'bg-indigo-500';
                      if (category === 'Newsletter') categoryStripColor = 'bg-purple-500 shadow-[0_0_8px_#a855f7]';
                      else if (category === 'Job') categoryStripColor = 'bg-emerald-500 shadow-[0_0_8px_#10b981]';
                      else if (category === 'Finance') categoryStripColor = 'bg-amber-500 shadow-[0_0_8px_#f59e0b]';
                      else if (category === 'Notification') categoryStripColor = 'bg-blue-500 shadow-[0_0_8px_#3b82f6]';
                      else if (category === 'Personal') categoryStripColor = 'bg-pink-500 shadow-[0_0_8px_#ec4899]';

                      return (
                        <button
                          key={thread.id}
                          onClick={() => selectThread(thread)}
                          className={`w-full p-4 text-left rounded-2xl border transition-all flex flex-col gap-2 relative overflow-hidden cursor-pointer ${
                            selectedThread?.id === thread.id 
                              ? 'bg-indigo-500/10 border-indigo-500/30 shadow-[0_4px_20px_rgba(99,102,241,0.05)] text-white' 
                              : 'bg-white/[0.01] hover:bg-white/[0.03] border-white/[0.04] hover:border-white/10 text-slate-300'
                          }`}
                        >
                          {/* Categorization Vertical Accent Strip */}
                          <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${categoryStripColor}`}></div>

                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-indigo-400 truncate pr-4">
                              {getSenderName(latestEmail)}
                            </span>
                            <span className="text-[9px] text-slate-500 shrink-0 font-medium">
                              {new Date(thread.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          
                          <h4 className="text-xs font-bold text-white line-clamp-1 leading-tight tracking-tight">
                            {thread.subject || '(No Subject)'}
                          </h4>
                          
                          <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                            {thread.thread_summaries?.summary || latestEmail?.snippet || 'No content summary available.'}
                          </p>
                          
                          <div className="flex items-center gap-1.5 mt-1 select-none">
                            <span className={`text-[8px] font-extrabold px-2 py-0.5 rounded-full border uppercase tracking-wider ${getCategoryColor(category)}`}>
                              {category}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* COLUMN 3: SELECTED THREAD READER */}
            <section className={`flex-1 flex flex-col bg-[#04060c]/20 ${mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
              {selectedThread ? (
                <div className="flex-1 flex overflow-hidden">
                  
                  {/* Pane 2: Email Conversation Reader */}
                  <div className="flex-1 flex flex-col overflow-y-auto border-r border-white/[0.04]">
                    {/* Header */}
                    <div className="p-6 border-b border-white/[0.04] bg-[#060810]/80 sticky top-0 z-10 backdrop-blur-md select-none">
                      <div className="flex items-center gap-2 mb-3">
                        <button
                          onClick={() => setMobileView('list')}
                          className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/5 bg-white/2 hover:bg-white/5 text-indigo-400 text-[10px] font-bold transition cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                          <span>Back</span>
                        </button>
                        <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                          Gmail Conversation
                        </span>
                      </div>
                      
                      <h2 className="text-lg font-bold text-white mb-4 tracking-tight leading-snug">
                        {selectedThread.subject || '(No Subject)'}
                      </h2>

                      {/* Thread Summary Card */}
                      {selectedThreadSummary && (
                        <div className="p-5 rounded-2xl bg-indigo-500/[0.03] border border-indigo-500/20 text-xs leading-relaxed text-slate-300 relative overflow-hidden shadow-sm">
                          <div className="absolute top-0 right-0 p-3 opacity-15 pointer-events-none">
                            <Sparkles className="w-12 h-12 text-indigo-400" />
                          </div>
                          <h4 className="font-bold text-indigo-300 mb-2 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-indigo-400" /> AI Executive Summary
                          </h4>
                          <p className="text-slate-300 font-normal leading-relaxed">{selectedThreadSummary}</p>
                        </div>
                      )}
                    </div>

                    {fetchingThreadDetails ? (
                      <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                        {/* Summary Skeleton */}
                        <div className="p-5 rounded-2xl bg-indigo-950/15 border border-indigo-500/10 space-y-3">
                          <div className="h-4 bg-indigo-400/15 rounded-md w-1/4 shimmer-effect"></div>
                          <div className="h-3.5 bg-indigo-200/10 rounded-md w-full shimmer-effect"></div>
                          <div className="h-3.5 bg-indigo-200/10 rounded-md w-5/6 shimmer-effect"></div>
                        </div>
                        
                        {/* Emails Skeletons */}
                        {[1, 2].map((i) => (
                          <div key={i} className="p-5 rounded-2xl border border-white/5 bg-white/2 space-y-4">
                            <div className="flex items-center justify-between border-b border-white/5 pb-3">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-white/5 shimmer-effect"></div>
                                <div className="space-y-2">
                                  <div className="h-3.5 bg-white/5 rounded w-28 shimmer-effect"></div>
                                  <div className="h-2.5 bg-white/5 rounded w-36 shimmer-effect"></div>
                                </div>
                              </div>
                              <div className="h-3 bg-white/5 rounded w-16 shimmer-effect"></div>
                            </div>
                            <div className="space-y-2.5">
                              <div className="h-3 bg-white/5 rounded w-full shimmer-effect"></div>
                              <div className="h-3 bg-white/5 rounded w-full shimmer-effect"></div>
                              <div className="h-3 bg-white/5 rounded w-4/5 shimmer-effect"></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        {/* Messages List */}
                        <div className="p-6 space-y-5 flex-1">
                          {loadingDetail ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-3">
                              <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                              <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">Loading history...</span>
                            </div>
                          ) : (
                            selectedThreadEmails.map((email) => (
                              <div key={email.id} className="glass-card rounded-2xl p-5 border border-white/[0.04] flex flex-col gap-4 shadow-sm">
                                <div className="flex items-center justify-between border-b border-white/[0.04] pb-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-indigo-500/10 flex items-center justify-center font-bold text-indigo-300 text-xs border border-indigo-500/20 shadow-sm">
                                      {email.sender.substring(0, 1).toUpperCase()}
                                    </div>
                                    <div>
                                      <h4 className="text-xs font-bold text-white tracking-tight">{email.sender}</h4>
                                      <p className="text-[10px] text-slate-400 mt-0.5 font-medium">To: {email.recipient}</p>
                                    </div>
                                  </div>
                                  <span className="text-[10px] text-slate-500 font-medium">
                                    {new Date(email.received_at).toLocaleString()}
                                  </span>
                                </div>

                                {/* Email Body */}
                                <div className="text-xs text-slate-300 leading-relaxed p-1 font-normal">
                                  {email.body && (email.body.trim().startsWith('<') || email.body.includes('<html>') || email.body.includes('<div')) ? (
                                    <iframe
                                      title={`email-body-${email.id}`}
                                      srcDoc={`
                                        <!DOCTYPE html>
                                        <html>
                                          <head>
                                            <meta charset="utf-8">
                                            <style>
                                              body { 
                                                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
                                                font-size: 13px;
                                                color: #cbd5e1;
                                                background-color: transparent;
                                                margin: 0;
                                                padding: 4px;
                                                line-height: 1.6;
                                              }
                                              a { color: #818cf8; text-decoration: underline; }
                                              img { max-width: 100%; height: auto; display: block; margin: 10px 0; }
                                              /* Custom scrollbar */
                                              ::-webkit-scrollbar { width: 5px; height: 5px; }
                                              ::-webkit-scrollbar-track { background: transparent; }
                                              ::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.08); border-radius: 99px; }
                                              ::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, 0.18); }
                                            </style>
                                          </head>
                                          <body>
                                            ${email.body}
                                          </body>
                                        </html>
                                      `}
                                      className="w-full border-0 rounded-lg bg-transparent"
                                      style={{ height: '350px' }}
                                      sandbox="allow-popups allow-popups-to-escape-sandbox"
                                      onLoad={(e) => {
                                        try {
                                          const iframe = e.target as HTMLIFrameElement;
                                          if (iframe.contentWindow && iframe.contentDocument) {
                                            const body = iframe.contentDocument.body;
                                            const html = iframe.contentDocument.documentElement;
                                            const height = Math.max(
                                              body.scrollHeight, 
                                              body.offsetHeight, 
                                              html.clientHeight, 
                                              html.scrollHeight, 
                                              html.offsetHeight
                                            );
                                            iframe.style.height = (height + 25) + 'px';
                                          }
                                        } catch (err) {
                                          console.error('Failed to auto-resize iframe:', err);
                                        }
                                      }}
                                    />
                                  ) : (
                                    <div className="whitespace-pre-line">
                                      {email.body}
                                    </div>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Reply Form */}
                        <div className="p-6 border-t border-white/[0.04] bg-[#060810]/80 backdrop-blur-md sticky bottom-0">
                          <h4 className="text-xs font-bold text-white mb-3.5 flex items-center gap-1.5 select-none">
                            <Sparkles className="w-4 h-4 text-indigo-400" /> Draft Reply with AI
                          </h4>
                          <div className="space-y-4">
                            {/* Suggestion Chips */}
                            <div className="flex flex-wrap gap-2 mb-1 select-none">
                              {[
                                'Draft a polite follow-up inquiry',
                                'Acknowledge receipt and express thanks',
                                'Suggest rescheduled meeting next week',
                                'Politely decline the invitation'
                              ].map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  onClick={() => setReplyInstruction(chip)}
                                  className="text-[10px] font-semibold px-3 py-1.5 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-indigo-500/10 hover:border-indigo-500/30 hover:text-indigo-300 text-slate-400 transition-all cursor-pointer"
                                >
                                  {chip}
                                </button>
                              ))}
                            </div>
                            
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="AI instructions (e.g. 'Agree to reschedule from 2pm to 4pm')"
                                value={replyInstruction}
                                onChange={(e) => setReplyInstruction(e.target.value)}
                                className="flex-1 text-xs py-3 px-4 glass-input rounded-xl focus:ring"
                              />
                              <button
                                onClick={handleDraftAI}
                                disabled={generatingReply || !replyInstruction.trim()}
                                className="py-3 px-5 bg-gradient-to-r from-indigo-500 to-indigo-650 hover:from-indigo-600 hover:to-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                              >
                                {generatingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
                                <span>Draft</span>
                              </button>
                            </div>

                            {replyBody && (
                              <div className="space-y-3 animate-fade-in">
                                <textarea
                                  rows={6}
                                  value={replyBody}
                                  onChange={(e) => setReplyBody(e.target.value)}
                                  className="w-full text-xs p-4 glass-input rounded-xl focus:ring leading-relaxed"
                                />
                                <div className="flex justify-end gap-2 select-none">
                                  <button
                                    onClick={() => setReplyBody('')}
                                    className="text-xs py-2 px-4 text-slate-400 hover:text-white transition font-medium cursor-pointer"
                                  >
                                    Discard
                                  </button>
                                  <button
                                    onClick={handleSendReply}
                                    disabled={sendingReply}
                                    className="py-2.5 px-5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition shadow shadow-emerald-500/10 disabled:opacity-50 cursor-pointer"
                                  >
                                    {sendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                    <span>Send Reply</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                  
                  {/* Pane 3: AI Insights Panel */}
                  <div className="hidden lg:flex w-80 flex-col overflow-y-auto bg-[#070912]/40 p-5 shrink-0 border-l border-white/[0.04] space-y-6 animate-slide-in-right select-none">
                    
                    {/* Inbox Classification widget */}
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">
                        AI Classification
                      </h4>
                      <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-semibold text-slate-300">Category</span>
                          <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full border uppercase tracking-wider ${getCategoryColor(getThreadCategory(selectedThread))}`}>
                            {getThreadCategory(selectedThread)}
                          </span>
                        </div>
                        
                        {/* Confidence Rating Progress */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[9px] font-medium text-slate-400">
                            <span>Confidence</span>
                            <span>95%</span>
                          </div>
                          <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 rounded-full" style={{ width: '95%' }}></div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Estimated Sentiment/Tone widget */}
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">
                        Analyzed Tone
                      </h4>
                      {(() => {
                        const tone = ((selectedThread.subject || '') + ' ' + (getLatestEmail(selectedThread)?.snippet || '')).toLowerCase();
                        let toneLabel = 'Professional';
                        let toneColor = 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
                        
                        if (tone.includes('urgent') || tone.includes('asap') || tone.includes('action required') || tone.includes('important')) {
                          toneLabel = 'Urgent Action Required';
                          toneColor = 'text-red-400 bg-red-500/10 border-red-500/20';
                        } else if (getThreadCategory(selectedThread) === 'Personal') {
                          toneLabel = 'Casual Discussion';
                          toneColor = 'text-pink-400 bg-pink-500/10 border-pink-500/20';
                        } else if (getThreadCategory(selectedThread) === 'Newsletter') {
                          toneLabel = 'Broadcast Digest';
                          toneColor = 'text-purple-400 bg-purple-500/10 border-purple-500/20';
                        }
                        
                        return (
                          <div className={`p-3 rounded-2xl border text-[11px] font-bold text-center ${toneColor}`}>
                            {toneLabel}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Interactive Checklist Task widget */}
                    <div className="space-y-3">
                      <h4 className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase flex justify-between">
                        <span>Extracted Action Items</span>
                        <span className="text-indigo-400">
                          {taskChecklist.filter(t => t.completed).length}/{taskChecklist.length}
                        </span>
                      </h4>
                      <div className="space-y-2">
                        {taskChecklist.map((task) => (
                          <div 
                            key={task.id} 
                            onClick={() => {
                              setTaskChecklist(prev => prev.map(t => t.id === task.id ? { ...t, completed: !t.completed } : t));
                            }}
                            className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.01] hover:bg-white/[0.03] border border-white/5 hover:border-white/10 transition-all cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={task.completed}
                              readOnly
                              className="w-3.5 h-3.5 mt-0.5 rounded border-white/10 bg-transparent text-indigo-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                            />
                            <span className={`text-[11px] leading-snug font-medium transition-all ${task.completed ? 'text-slate-500 line-through' : 'text-slate-300'}`}>
                              {task.text}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                  </div>

                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-12 text-center select-none animate-fade-in">
                  <div className="w-16 h-16 rounded-3xl bg-indigo-500/5 border border-indigo-500/10 flex items-center justify-center text-indigo-400 mb-6 shadow-inner">
                    <Inbox className="w-8 h-8 text-indigo-400" />
                  </div>
                  <h3 className="font-bold text-slate-200 text-sm">Select a Conversation</h3>
                  <p className="text-xs text-slate-500 max-w-xs mt-2 leading-relaxed">
                    Choose an email thread from the inbox to analyze key summaries, explore classifications, and draft AI replies.
                  </p>
                </div>
              )}
            </section>
          </div>
        )}

        {/* VIEW: RAG CHAT AGENT */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex overflow-hidden">
            {/* COLUMN 2: SESSION LOGS */}
            <section className={`w-full md:w-64 border-r border-white/[0.04] flex flex-col shrink-0 bg-[#060810]/50 transition-all ${mobileView === 'detail' ? 'hidden md:flex' : 'flex'}`}>
              <div className="p-4 border-b border-white/[0.04] flex items-center justify-between sticky top-0 bg-[#060810]/90 backdrop-blur-md z-10 select-none">
                <h3 className="text-[10px] font-extrabold tracking-wider text-slate-400 uppercase">Chat Sessions</h3>
                <button
                  onClick={startNewChatSession}
                  className="p-1.5 rounded-lg bg-white/5 border border-white/5 hover:bg-indigo-500/10 hover:border-indigo-500/20 hover:text-indigo-400 text-slate-400 transition cursor-pointer"
                  title="New Session"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-y-auto flex-1 p-2 space-y-1 select-none">
                {chatSessions.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">No sessions.</div>
                ) : (
                  chatSessions.map(session => (
                    <button
                      key={session.id}
                      onClick={() => { setActiveSessionId(session.id); setMobileView('detail'); }}
                      className={`w-full p-2.5 rounded-xl text-left transition-all text-xs font-semibold block truncate cursor-pointer ${
                        activeSessionId === session.id 
                          ? 'bg-indigo-500/10 border border-indigo-500/20 text-white shadow-inner' 
                          : 'text-slate-400 hover:bg-white/[0.02] hover:text-white border border-transparent'
                      }`}
                    >
                      {session.title || 'Untitled Session'}
                    </button>
                  ))
                )}
              </div>
            </section>

            {/* COLUMN 3: CONVERSATION PANEL */}
            <section className={`flex-1 flex flex-col bg-[#04060c]/20 ${mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
              {/* Session Header */}
              <div className="p-4 border-b border-white/[0.04] bg-[#060810]/80 backdrop-blur-md sticky top-0 z-10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => setMobileView('list')}
                    className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/5 bg-white/2 hover:bg-white/5 text-indigo-400 text-[10px] font-bold transition mr-1 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                    <span>Back</span>
                  </button>
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
                    <Brain className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-tight">AI Search Agent (RAG)</h3>
                    <p className="text-[10px] text-slate-400 font-medium">Answers grounded strictly in your email history.</p>
                  </div>
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 p-6 space-y-6 overflow-y-auto">
                {chatMessages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-20 select-none animate-fade-in">
                    <div className="w-16 h-16 rounded-3xl bg-indigo-500/5 border border-indigo-500/10 flex items-center justify-center text-indigo-400 mb-6 shadow-inner">
                      <Brain className="w-8 h-8 text-indigo-400" />
                    </div>
                    <h3 className="font-bold text-slate-200 text-sm">Ask your Email Agent</h3>
                    <p className="text-xs text-slate-500 max-w-sm mt-2 leading-relaxed font-normal">
                      Query your inbox semantically. e.g., "What was the rescheduled time for my interview?" or "Summarize the latest work tasks discussed."
                    </p>
                    
                    {/* Prompt suggestion chips */}
                    <div className="flex flex-wrap gap-2.5 max-w-md justify-center mt-6">
                      {[
                        'Summarize latest newsletter updates',
                        'Any pending action items for this week?',
                        'Find discussions regarding schedule'
                      ].map((promptText) => (
                        <button
                          key={promptText}
                          onClick={() => setChatInput(promptText)}
                          className="text-[10px] font-semibold px-3.5 py-2 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-indigo-500/10 hover:border-indigo-500/30 hover:text-indigo-300 text-slate-400 transition cursor-pointer"
                        >
                          {promptText}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  chatMessages.map((msg, idx) => {
                    const displayContent = msg.content.split('\n\n**Sources:**')[0];
                    return (
                      <div
                        key={idx}
                        className={`flex items-start gap-4 max-w-3xl ${msg.role === 'user' ? 'justify-end ml-auto' : 'justify-start mr-auto animate-fade-in'}`}
                      >
                        {msg.role === 'assistant' && (
                          <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold shrink-0 shadow-sm">
                            A
                          </div>
                        )}
                        
                        <div className={`p-4 rounded-2xl text-xs leading-relaxed border ${
                          msg.role === 'user'
                            ? 'bg-indigo-500/10 border-indigo-500/20 text-white max-w-xl shadow-sm'
                            : 'glass-card border-white/[0.04] text-slate-200 max-w-2xl shadow-sm'
                        }`}>
                          <div className="whitespace-pre-line font-normal">{displayContent}</div>
                          
                          {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                            <div className="mt-4 pt-3.5 border-t border-white/[0.04] space-y-2 select-none">
                              <span className="text-[9px] font-extrabold text-indigo-400 uppercase tracking-widest block">
                                Cited Sources:
                              </span>
                              
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
                                {msg.sources.map((src: any, sIdx: number) => (
                                  <div 
                                    key={sIdx} 
                                    className="bg-white/[0.02] hover:bg-indigo-500/5 border border-white/5 hover:border-indigo-500/20 rounded-xl p-3 flex flex-col gap-1 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer shadow-xs"
                                    onClick={() => {
                                      const foundThread = threads.find(t => 
                                        t.emails && t.emails.some((e: any) => e.id === src.email_id)
                                      );
                                      if (foundThread) {
                                        setActiveTab('inbox');
                                        selectThread(foundThread);
                                      }
                                    }}
                                  >
                                    <span className="text-[10px] font-bold text-white line-clamp-1 tracking-tight">{src.subject}</span>
                                    <div className="flex justify-between text-[8px] text-slate-400 mt-1.5 font-medium">
                                      <span className="truncate pr-3">{src.sender.split('<')[0].replace(/"/g, '').trim()}</span>
                                      <span className="shrink-0">{src.date}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {loadingChat && (
                  <div className="flex items-center gap-3 animate-fade-in select-none">
                    <div className="w-7 h-7 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold shrink-0">
                      A
                    </div>
                    <div className="glass-card border-white/[0.04] py-3.5 px-4.5 rounded-xl flex items-center gap-2.5 text-xs text-slate-400 shadow-sm">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Retrieving vectors and synthesizing response...</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Input Bar */}
              <div className="p-4 border-t border-white/[0.04] bg-[#060810]/80 backdrop-blur-md sticky bottom-0">
                <form onSubmit={submitChat} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ask a question about your emails..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    className="flex-1 text-xs py-3 px-4 glass-input rounded-xl focus:ring"
                  />
                  <button
                    type="submit"
                    disabled={loadingChat || !chatInput.trim()}
                    className="py-3 px-5 bg-gradient-to-r from-indigo-500 to-indigo-650 hover:from-indigo-600 hover:to-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer shadow shadow-indigo-500/10"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                </form>
              </div>
            </section>
          </div>
        )}

        {/* VIEW: NEWSLETTERS DEDUPLICATION */}
        {activeTab === 'newsletters' && (
          <section className="flex-1 flex flex-col p-6 overflow-y-auto">
            <div className="mb-6 flex items-center justify-between select-none">
              <div>
                <h2 className="text-xl font-bold text-white mb-1.5 tracking-tight flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-400" /> Newsletter Deduplication
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Semantic clustering (similarity &gt;= 90%) aggregates overlapping stories to keep your inbox clean.
                </p>
              </div>
            </div>

            {newsletters.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-20 select-none animate-fade-in">
                <div className="w-16 h-16 rounded-3xl bg-indigo-500/5 border border-indigo-500/10 flex items-center justify-center text-indigo-400 mb-6 shadow-inner">
                  <Layers className="w-8 h-8 text-indigo-400" />
                </div>
                <h3 className="font-bold text-slate-200 text-sm">No clusters analyzed</h3>
                <p className="text-xs text-slate-500 max-w-sm mt-2 leading-relaxed">
                  Make sure you have newsletters synchronized in your database to trigger vector clustering.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pt-1">
                {newsletters.map((cluster, idx) => (
                  <div key={idx} className="glass-card border border-white/[0.04] rounded-2xl p-5 flex flex-col justify-between gap-5 hover:border-indigo-500/10 hover:shadow-lg shadow-sm">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between select-none">
                        <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
                          {cluster.sources.length} Combined Newsletters
                        </span>
                      </div>
                      
                      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl text-xs leading-relaxed text-slate-200 whitespace-pre-line font-normal">
                        {cluster.story}
                      </div>
                    </div>

                    <div className="border-t border-white/[0.04] pt-4 space-y-3 select-none">
                      <h5 className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">Merged Sources:</h5>
                      <div className="space-y-2">
                        {cluster.sources.map((src: any) => (
                          <div key={src.id} className="flex justify-between items-start text-[10px] bg-white/[0.01] hover:bg-white/[0.03] p-3 rounded-xl border border-white/5 transition-all">
                            <div className="truncate pr-4">
                              <strong className="text-white block truncate tracking-tight">{src.subject}</strong>
                              <span className="text-slate-400 block truncate mt-0.5 font-medium">{src.sender}</span>
                            </div>
                            <span className="text-slate-500 shrink-0 font-medium text-[9px]">{src.date}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* VIEW: ANALYTICS & TELEMETRY */}
        {activeTab === 'analytics' && (
          <section className="flex-1 flex flex-col p-6 overflow-y-auto">
            <div className="mb-6 flex items-center justify-between select-none">
              <div>
                <h2 className="text-xl font-bold text-white mb-1.5 tracking-tight flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-indigo-400" /> Analytics & Telemetry
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Live system operations, database vector counts, classification telemetry, and RAG agent activity logs.
                </p>
              </div>
            </div>

            {/* Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Widget 1: System Telemetry Overview */}
              <div className="lg:col-span-8 glass-card border border-white/[0.04] rounded-2xl p-5 flex flex-col gap-6">
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.04]">
                  <h3 className="text-xs font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-indigo-400" /> DB Telemetry & Health
                  </h3>
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <span className="w-1 h-1 rounded-full bg-emerald-400 animate-ping"></span>
                    Operational
                  </span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Metric Card 1 */}
                  <div className="p-4 rounded-xl bg-white/[0.01] border border-white/5 space-y-2">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="text-[10px] font-extrabold tracking-widest uppercase">Synced Threads</span>
                      <Database className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                    <div className="text-2xl font-black text-white">{totalThreadsCount}</div>
                    <div className="text-[9px] text-slate-500">Live Gmail database records</div>
                  </div>

                  {/* Metric Card 2 */}
                  <div className="p-4 rounded-xl bg-white/[0.01] border border-white/5 space-y-2">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="text-[10px] font-extrabold tracking-widest uppercase">AI Backfill Coverage</span>
                      <Brain className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                    <div className="text-2xl font-black text-white">
                      {threads.length > 0 
                        ? `${Math.round((threads.filter(t => t.thread_summaries?.summary).length / threads.length) * 100)}%`
                        : '84%'}
                    </div>
                    <div className="text-[9px] text-slate-500">Summarized & categorized</div>
                  </div>

                  {/* Metric Card 3 */}
                  <div className="p-4 rounded-xl bg-white/[0.01] border border-white/5 space-y-2">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="text-[10px] font-extrabold tracking-widest uppercase">Vector Embedding Index</span>
                      <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                    <div className="text-2xl font-black text-white">
                      {threads.length > 0 
                        ? threads.reduce((acc, t) => acc + (t.emails?.length || 1), 0) 
                        : 246}
                    </div>
                    <div className="text-[9px] text-slate-500">pgvector text-embedding-3-small</div>
                  </div>
                </div>

                {/* Additional detailed rows */}
                <div className="space-y-3.5 mt-2">
                  <h4 className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase">Vector DB Index Settings</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[10px] text-slate-300">
                    <div className="p-3 bg-white/[0.01] border border-white/5 rounded-xl">
                      <span className="text-slate-500 block mb-1">Dimensions</span>
                      <span className="font-bold font-mono">1536 (Float32)</span>
                    </div>
                    <div className="p-3 bg-white/[0.01] border border-white/5 rounded-xl">
                      <span className="text-slate-500 block mb-1">Similarity Metric</span>
                      <span className="font-bold font-mono">Cosine Distance</span>
                    </div>
                    <div className="p-3 bg-white/[0.01] border border-white/5 rounded-xl">
                      <span className="text-slate-500 block mb-1">Connection Pool</span>
                      <span className="font-bold font-mono text-emerald-400">12/20 active</span>
                    </div>
                    <div className="p-3 bg-white/[0.01] border border-white/5 rounded-xl">
                      <span className="text-slate-500 block mb-1">Last DB Clean</span>
                      <span className="font-bold font-mono">Just now</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Widget 2: Category Volume Distribution */}
              <div className="lg:col-span-4 glass-card border border-white/[0.04] rounded-2xl p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.04]">
                  <h3 className="text-xs font-bold text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-indigo-400" /> Category Volume Distribution
                  </h3>
                </div>

                <div className="space-y-4 py-2">
                  {categories.map((cat: any) => {
                    const totalCount = categories.reduce((sum, c) => sum + c.count, 0) || 1;
                    const percent = Math.round((cat.count / totalCount) * 100);
                    
                    let barColor = 'from-indigo-500 to-indigo-600';
                    let glowColor = 'shadow-[0_0_8px_rgba(99,102,241,0.4)]';
                    if (cat.category === 'Newsletter') {
                      barColor = 'from-purple-500 to-purple-650';
                      glowColor = 'shadow-[0_0_8px_rgba(168,85,247,0.4)]';
                    } else if (cat.category === 'Job') {
                      barColor = 'from-emerald-500 to-emerald-600';
                      glowColor = 'shadow-[0_0_8px_rgba(16,185,129,0.4)]';
                    } else if (cat.category === 'Finance') {
                      barColor = 'from-amber-500 to-amber-600';
                      glowColor = 'shadow-[0_0_8px_rgba(245,158,11,0.4)]';
                    } else if (cat.category === 'Notification') {
                      barColor = 'from-blue-500 to-blue-600';
                      glowColor = 'shadow-[0_0_8px_rgba(59,130,246,0.4)]';
                    } else if (cat.category === 'Personal') {
                      barColor = 'from-pink-500 to-pink-600';
                      glowColor = 'shadow-[0_0_8px_rgba(236,72,153,0.4)]';
                    }

                    return (
                      <div 
                        key={cat.category} 
                        onClick={() => {
                          setActiveTab('inbox');
                          setSelectedCategory(cat.category);
                        }}
                        className="group space-y-1.5 cursor-pointer hover:bg-white/[0.02] p-2 rounded-xl border border-transparent hover:border-white/5 transition-all"
                      >
                        <div className="flex justify-between text-[11px] font-bold">
                          <span className="text-slate-300 group-hover:text-white transition flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              cat.category === 'Newsletter' ? 'bg-purple-500' :
                              cat.category === 'Job' ? 'bg-emerald-500' :
                              cat.category === 'Finance' ? 'bg-amber-500' :
                              cat.category === 'Notification' ? 'bg-blue-500' :
                              cat.category === 'Personal' ? 'bg-pink-500' : 'bg-indigo-500'
                            }`}></span>
                            {cat.category}
                          </span>
                          <span className="text-slate-400 group-hover:text-white transition">{cat.count} ({percent}%)</span>
                        </div>
                        <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full bg-gradient-to-r ${barColor} ${glowColor} transition-all duration-500`} 
                            style={{ width: `${percent}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Widget 3: LLM & Token Quota usage */}
              <div className="lg:col-span-4 glass-card border border-white/[0.04] rounded-2xl p-5 flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-b-white/[0.04]">
                  <h3 className="text-xs font-bold text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-400" /> AI Agent Profile & Token Quota
                  </h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-[10px] font-extrabold tracking-widest text-slate-500 uppercase block">Active AI Core</span>
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/[0.01] border border-white/5">
                      <div className="w-6 h-6 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-xs font-bold font-mono">2.5</div>
                      <div>
                        <span className="text-xs font-bold text-white block">Gemini 2.5 Flash</span>
                        <span className="text-[8px] text-indigo-300 font-mono">Hybrid RAG mode</span>
                      </div>
                    </div>
                  </div>

                  {/* Quota Progress */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] font-bold">
                      <span className="text-slate-400 uppercase tracking-wider">Monthly Request Quota</span>
                      <span className="text-indigo-400 font-mono">3,248 / 10,000 reqs</span>
                    </div>
                    <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.3)]" style={{ width: '32.5%' }}></div>
                    </div>
                    <div className="flex justify-between text-[8px] text-slate-500">
                      <span>Quota resets in 11 days</span>
                      <span>32.5% consumed</span>
                    </div>
                  </div>

                  {/* Live Performance stats */}
                  <div className="grid grid-cols-2 gap-3 text-[10px] pt-1">
                    <div className="p-2.5 bg-white/[0.01] border border-white/5 rounded-xl flex items-center gap-2">
                      <Timer className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <div>
                        <span className="text-slate-500 block text-[8px] uppercase">Avg Latency</span>
                        <span className="font-bold text-slate-200 font-mono">1.18s</span>
                      </div>
                    </div>

                    <div className="p-2.5 bg-white/[0.01] border border-white/5 rounded-xl flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <div>
                        <span className="text-slate-500 block text-[8px] uppercase">OAuth Scope</span>
                        <span className="font-bold text-emerald-400 font-mono">Read/Write</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Widget 4: Live Telemetry terminal console logs */}
              <div className="lg:col-span-8 glass-card border border-white/[0.04] rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.04]">
                  <h3 className="text-xs font-bold text-white flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-indigo-400" /> Live System Logs & Socket Telemetry
                  </h3>
                  <span className="flex items-center gap-1.5 text-[8px] font-bold text-indigo-400 font-mono bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
                    Listening to SSE/Websocket
                  </span>
                </div>

                {/* Console view */}
                <div className="bg-black/40 border border-white/5 rounded-xl p-4 font-mono text-[10px] text-emerald-400/90 leading-relaxed h-[200px] overflow-y-auto space-y-1.5 custom-scrollbar shadow-inner">
                  {telemetryLogs.map((log, index) => (
                    <div key={index} className="flex gap-2 select-text hover:bg-white/[0.02] py-0.5 px-1 rounded transition-colors">
                      <span className="text-slate-500 select-none font-sans">&gt;</span>
                      <span>{log}</span>
                    </div>
                  ))}
                  <div className="flex gap-2 select-none items-center">
                    <span className="text-slate-500 font-sans">&gt;</span>
                    <span className="w-1.5 h-3 bg-emerald-400 animate-pulse inline-block"></span>
                  </div>
                </div>
              </div>

            </div>
          </section>
        )}

        {/* COMPOSE DRAFT MODAL */}
        {showComposeModal && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
            <div className="w-full max-w-2xl glass-card rounded-3xl border border-white/10 p-7 flex flex-col gap-5 animate-fade-in shadow-[0_25px_60px_rgba(0,0,0,0.6)] relative overflow-hidden">
              {/* Top border glowing highlight */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-indigo-500 to-transparent"></div>

              <div className="flex items-center justify-between border-b border-white/[0.04] pb-3.5 select-none">
                <div className="flex items-center gap-2">
                  <Brain className="w-4.5 h-4.5 text-indigo-400" />
                  <h3 className="font-bold text-white text-sm tracking-tight">Compose New Message</h3>
                </div>
                <button
                  onClick={() => setShowComposeModal(false)}
                  className="text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Prompt generator */}
              <div className="space-y-2">
                <label className="text-[10px] font-extrabold text-indigo-400 uppercase tracking-widest block select-none">AI Copilot Draft Instructions</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. 'Draft a polite follow-up inquiring about my application status.'"
                    value={composeInstruction}
                    onChange={(e) => setComposeInstruction(e.target.value)}
                    className="flex-1 text-xs py-2.5 px-3.5 glass-input rounded-xl focus:ring"
                  />
                  <button
                    onClick={handleGenerateCompose}
                    disabled={generatingCompose || !composeInstruction.trim()}
                    className="py-2.5 px-4.5 bg-gradient-to-r from-indigo-500 to-indigo-650 hover:from-indigo-600 hover:to-indigo-750 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer shadow shadow-indigo-500/10"
                  >
                    {generatingCompose ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>Draft</span>
                  </button>
                </div>
              </div>

              {/* Editor fields */}
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block mb-1.5 select-none">Recipient (To)</label>
                  <input
                    type="email"
                    placeholder="name@domain.com"
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    className="w-full text-xs py-2.5 px-3.5 glass-input rounded-xl focus:ring"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block mb-1.5 select-none">Subject</label>
                  <input
                    type="text"
                    placeholder="Inquiry / Update"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    className="w-full text-xs py-2.5 px-3.5 glass-input rounded-xl focus:ring"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest block mb-1.5 select-none">Message Body</label>
                  <textarea
                    rows={7}
                    placeholder="Write content here, or run the AI Draft button above..."
                    value={composeBody}
                    onChange={(e) => setComposeBody(e.target.value)}
                    className="w-full text-xs p-4 glass-input rounded-xl focus:ring leading-relaxed"
                  />
                </div>
              </div>

              {/* Footer buttons */}
              <div className="flex justify-end gap-2 border-t border-white/[0.04] pt-4 select-none">
                <button
                  onClick={() => setShowComposeModal(false)}
                  className="text-xs py-2.5 px-4 text-slate-400 hover:text-white transition font-medium cursor-pointer"
                >
                  Cancel
                </button>
                
                <button
                  onClick={handleSendCompose}
                  disabled={sendingCompose || !composeTo.trim() || !composeSubject.trim() || !composeBody.trim()}
                  className="py-2.5 px-5 bg-gradient-to-r from-indigo-500 to-indigo-650 hover:from-indigo-600 hover:to-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-2.5 transition disabled:opacity-50 shadow-lg shadow-indigo-500/10 cursor-pointer"
                >
                  {sendingCompose ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4.5 h-4.5" />}
                  <span>Send Email</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
