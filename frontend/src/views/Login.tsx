import React, { useState } from 'react';
import axios from 'axios';
import { Mail, Shield, BrainCircuit, RefreshCw, Layers, AlertCircle } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const Login: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`${API_BASE}/auth/google/url`);
      if (response.data && response.data.url) {
        window.location.href = response.data.url;
      } else {
        throw new Error('OAuth URL not returned from server.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.error || err.message || 'Failed to initialize Gmail connection.');
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 relative overflow-hidden select-none">
      {/* Modern Mesh Grid Background & Ambient Glow Circles */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-500/10 rounded-full filter blur-[180px] -z-10 animate-pulse" style={{ animationDuration: '8s' }}></div>
      <div className="absolute top-1/3 right-1/4 w-[400px] h-[400px] bg-pink-500/5 rounded-full filter blur-[150px] -z-10 animate-pulse" style={{ animationDelay: '3s', animationDuration: '10s' }}></div>
      
      {/* Background Dots Pattern overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.015)_1px,transparent_1px)] [background-size:16px_16px] -z-20"></div>

      <div className="w-full max-w-xl glass-card rounded-3xl p-10 md:p-12 text-center animate-fade-in relative border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
        {/* Glow indicator at the top border */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-[2px] bg-gradient-to-r from-transparent via-indigo-400 to-transparent"></div>

        {/* Rotating Interactive Logo Icon wrapper */}
        <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-indigo-500/5 border border-indigo-500/15 text-indigo-400 mb-8 transition-transform duration-500 hover:rotate-[360deg]">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-indigo-500/20 via-transparent to-pink-500/20 animate-pulse"></div>
          <BrainCircuit className="w-11 h-11 relative z-10" />
        </div>

        {/* Title */}
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mb-3">
          <span className="bg-gradient-to-r from-white via-slate-100 to-indigo-300 bg-clip-text text-transparent">Aetheria</span>
        </h1>
        
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 mb-6">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping"></span>
          <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-widest">
            Gmail Sync Intelligence
          </span>
        </div>
        
        <p className="text-slate-400 text-sm max-w-md mx-auto mb-10 leading-relaxed font-normal">
          Unlock the true potential of your inbox. Synced threads, semantic categorization, intelligent summaries, and a local RAG agent, unified in a premium workspace.
        </p>

        {/* Features grid with modern hover transitions */}
        <div className="grid grid-cols-2 gap-4 text-left mb-10">
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-start gap-3.5 hover:bg-white/[0.04] hover:border-white/10 hover:-translate-y-0.5 transition-all duration-300">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <RefreshCw className="w-4 h-4 shrink-0" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white">Smart Sync</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">Incremental real-time update engine.</p>
            </div>
          </div>
          
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-start gap-3.5 hover:bg-white/[0.04] hover:border-white/10 hover:-translate-y-0.5 transition-all duration-300">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Layers className="w-4 h-4 shrink-0" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white">Categorization</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">Auto classification with confidence scores.</p>
            </div>
          </div>
          
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-start gap-3.5 hover:bg-white/[0.04] hover:border-white/10 hover:-translate-y-0.5 transition-all duration-300">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <BrainCircuit className="w-4 h-4 shrink-0" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white">RAG Chat Agent</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">Semantic search over your emails.</p>
            </div>
          </div>
          
          <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 flex items-start gap-3.5 hover:bg-white/[0.04] hover:border-white/10 hover:-translate-y-0.5 transition-all duration-300">
            <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
              <Shield className="w-4 h-4 shrink-0" />
            </div>
            <div>
              <h4 className="text-xs font-semibold text-white">Secure OAuth</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">Read-only tokens & encrypted credentials.</p>
            </div>
          </div>
        </div>

        {/* Action Button */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-2xl p-4 mb-6 text-left animate-fade-in flex items-center gap-2">
            <AlertCircle className="w-4.5 h-4.5 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          onClick={handleConnect}
          disabled={loading}
          className="w-full flex items-center justify-center gap-3 py-4 px-6 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-600 text-white font-semibold rounded-2xl shadow-lg transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_0_30px_rgba(99,102,241,0.25)] active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
        >
          {loading ? (
            <RefreshCw className="w-5 h-5 animate-spin" />
          ) : (
            <Mail className="w-5 h-5" />
          )}
          <span>Connect Gmail Account</span>
        </button>
        
        <p className="text-[10px] text-slate-500 mt-5 flex items-center justify-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-indigo-500/60" /> Powered by Google Gemini & Supabase. Secure token management.
        </p>
      </div>
    </div>
  );
};
