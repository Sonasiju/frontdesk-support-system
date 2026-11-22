import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Headphones, ShieldCheck, ArrowRight, Lock, Mail, Users } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('meera@arvo.com');
  const [password, setPassword] = useState('Password123!');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const DEMO_AGENTS = [
    { name: 'Meera Nair', email: 'meera@arvo.com', role: 'Support Lead' },
    { name: 'Rahul Sharma', email: 'rahul@arvo.com', role: 'Support Agent' },
    { name: 'Priya Patel', email: 'priya@arvo.com', role: 'Support Agent' },
    { name: 'Ananya Verma', email: 'ananya@arvo.com', role: 'Support Agent' },
    { name: 'Karthik Menon', email: 'karthik@arvo.com', role: 'Support Agent' },
    { name: 'Deepak Joshi', email: 'deepak@arvo.com', role: 'Support Agent' },
    { name: 'Sneha Rao', email: 'sneha@arvo.com', role: 'Support Agent' },
    { name: 'Vikram Singh', email: 'vikram@arvo.com', role: 'Support Agent' },
    { name: 'Rohit Kulkarni', email: 'rohit@arvo.com', role: 'Support Agent' },
  ];

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || loading) return;

    setLoading(true);
    setError(null);

    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (agentEmail: string) => {
    setEmail(agentEmail);
    setPassword('Password123!');
    setLoading(true);
    setError(null);
    try {
      await login(agentEmail, 'Password123!');
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Quick login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-500 mx-auto flex items-center justify-center text-white shadow-xl shadow-brand-900/50">
          <Headphones className="w-6 h-6" />
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-white">
          Frontdesk Support
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Arvo Systems Customer Ticket Management Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-slate-800/90 py-8 px-6 shadow-2xl rounded-2xl border border-slate-700/80 sm:px-8 space-y-6">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Agent Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-semibold transition shadow-md shadow-brand-900/40 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Logins for All 9 Support Agents */}
          <div className="pt-4 border-t border-slate-700/80">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
              <Users className="w-3.5 h-3.5 text-brand-400" />
              <span>1-Click Demo Login (All 9 Agents, Password: Password123!)</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_AGENTS.map((ag) => (
                <button
                  key={ag.email}
                  type="button"
                  onClick={() => handleQuickLogin(ag.email)}
                  className="p-2 text-left bg-slate-900/80 hover:bg-slate-700/80 border border-slate-700/60 rounded-lg transition text-[11px] text-slate-300 truncate"
                  title={`${ag.name} (${ag.email}) - ${ag.role}`}
                >
                  <p className="font-semibold text-white truncate">{ag.name.split(' ')[0]}</p>
                  <p className="text-[10px] text-slate-400 truncate">{ag.role.split(' ')[0]}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
