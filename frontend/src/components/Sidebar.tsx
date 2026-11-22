import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { User } from '../types';
import {
  LayoutDashboard,
  Inbox,
  UserCheck,
  PlusCircle,
  LogOut,
  ShieldCheck,
  Headphones,
  Users,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user, logout, switchAgent } = useAuth();
  const navigate = useNavigate();
  const [agents, setAgents] = useState<User[]>([]);

  useEffect(() => {
    authApi.listAgents().then((res) => setAgents(res.agents)).catch(() => {});
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { name: 'Dashboard', to: '/', icon: LayoutDashboard },
    { name: 'All Tickets', to: '/tickets', icon: Inbox },
    { name: 'My Tickets', to: '/my-tickets', icon: UserCheck },
    { name: 'Create Ticket', to: '/tickets/new', icon: PlusCircle },
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 border-r border-slate-800 min-h-screen">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-500 flex items-center justify-center text-white shadow-md shadow-brand-900/30">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-white text-base tracking-tight flex items-center gap-1.5">
              Frontdesk
              <span className="text-[10px] font-semibold bg-brand-500/20 text-brand-300 px-1.5 py-0.2 rounded border border-brand-500/30">
                v1.0
              </span>
            </h1>
            <p className="text-xs text-slate-400">Arvo Systems Support</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Main Menu
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Quick Agent Switcher for QA / Testing */}
      <div className="px-3 py-3 border-t border-slate-800/80 bg-slate-950/40">
        <div className="flex items-center justify-between px-2 mb-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Users className="w-3 h-3 text-indigo-400" /> Switch Agent (QA)
          </span>
        </div>
        <select
          value={user?.email || ''}
          onChange={(e) => switchAgent(e.target.value)}
          className="w-full text-xs bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-brand-500"
        >
          {agents.map((ag) => (
            <option key={ag.id} value={ag.email}>
              {ag.name} ({ag.role})
            </option>
          ))}
        </select>
      </div>

      {/* User Profile Card */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/60">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white text-xs font-bold uppercase shadow">
              {user?.name?.slice(0, 2) || 'AG'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
              <p className="text-[11px] text-slate-400 truncate flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-brand-400" />
                {user?.role}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Log Out"
            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
