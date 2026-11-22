import React from 'react';
import { Clock, CalendarCheck } from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const Header: React.FC<HeaderProps> = ({ title, subtitle, actions }) => {
  return (
    <header className="bg-white border-b border-slate-200 px-8 py-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-3">
          {/* Working hours pill */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-600">
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            <span className="font-medium text-slate-700">9:30 AM – 6:30 PM (Mon-Fri)</span>
            <span className="text-slate-400">|</span>
            <span className="flex items-center gap-1 text-slate-500">
              <CalendarCheck className="w-3 h-3 text-emerald-600" /> SLA Working Clock
            </span>
          </div>

          {actions}
        </div>
      </div>
    </header>
  );
};
