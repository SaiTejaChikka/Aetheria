import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

export const OAuthCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('Verifying authentication...');

  useEffect(() => {
    const token = searchParams.get('token');
    const email = searchParams.get('email');

    if (token && email) {
      setStatus('Authentication successful! Storing session keys...');
      localStorage.setItem('token', token);
      localStorage.setItem('email', email);
      
      // Short timeout for visual transition feedback
      setTimeout(() => {
        navigate('/dashboard');
      }, 1000);
    } else {
      setStatus('Authentication failed. Missing token parameters. Redirecting to login...');
      setTimeout(() => {
        navigate('/');
      }, 2000);
    }
  }, [searchParams, navigate]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen text-center px-4">
      <div className="glass-card rounded-2xl p-8 max-w-sm w-full flex flex-col items-center animate-fade-in">
        <Loader2 className="w-10 h-10 text-indigo-400 animate-spin mb-4" />
        <h3 className="text-lg font-medium text-white mb-2">Google Sync Authentication</h3>
        <p className="text-xs text-muted-foreground">{status}</p>
      </div>
    </div>
  );
};
