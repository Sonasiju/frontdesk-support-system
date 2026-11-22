import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../services/api';
import { DashboardStats } from '../types';
import { Header } from '../components/Header';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import {
  Inbox,
  Clock,
  AlertOctagon,
  UserCheck,
  CheckCircle2,
  PauseCircle,
  PlusCircle,
  Activity,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const data = await dashboardApi.getStats();
      setStats(data.stats);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    // Auto-refresh stats every 30 seconds
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50">
      <Header
        title="Support Overview"
        subtitle="Real-time ticket volume, agent load, and SLA compliance metrics."
        actions={
          <Link
            to="/tickets/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-semibold transition shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Create Ticket
          </Link>
        }
      />

      <main className="flex-1 p-8 max-w-7xl w-full mx-auto space-y-8">
        {loading && !stats ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
            {error}
          </div>
        ) : stats ? (
          <>
            {/* Top Metrics Row */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {/* Total */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">Total</span>
                  <Inbox className="w-4 h-4 text-slate-400" />
                </div>
                <div className="text-2xl font-bold text-slate-900">{stats.totalTickets}</div>
                <div className="text-[11px] text-slate-400 mt-1">All recorded cases</div>
              </div>

              {/* Open */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-blue-600 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">Open</span>
                  <Clock className="w-4 h-4 text-blue-500" />
                </div>
                <div className="text-2xl font-bold text-blue-700">{stats.openTickets}</div>
                <div className="text-[11px] text-slate-400 mt-1">Awaiting assignment</div>
              </div>

              {/* In Progress */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-indigo-600 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">In Progress</span>
                  <UserCheck className="w-4 h-4 text-indigo-500" />
                </div>
                <div className="text-2xl font-bold text-indigo-700">{stats.inProgressTickets}</div>
                <div className="text-[11px] text-slate-400 mt-1">Active investigations</div>
              </div>

              {/* Waiting on Customer */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-amber-600 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">Waiting</span>
                  <PauseCircle className="w-4 h-4 text-amber-500" />
                </div>
                <div className="text-2xl font-bold text-amber-700">{stats.waitingTickets}</div>
                <div className="text-[11px] text-amber-600/90 mt-1">SLA clock paused</div>
              </div>

              {/* Resolved */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between text-emerald-600 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider">Resolved</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="text-2xl font-bold text-emerald-700">{stats.resolvedTickets}</div>
                <div className="text-[11px] text-slate-400 mt-1">Closed successfully</div>
              </div>

              {/* Overdue */}
              <div className={`p-5 rounded-xl border shadow-sm ${
                stats.overdueTickets > 0 ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-white border-slate-200'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-rose-700">Overdue</span>
                  <AlertOctagon className="w-4 h-4 text-rose-600 animate-pulse" />
                </div>
                <div className="text-2xl font-bold text-rose-700">{stats.overdueTickets}</div>
                <div className="text-[11px] text-rose-600 mt-1">Exceeded working SLA</div>
              </div>
            </div>

            {/* Middle Section: Priorities & SLA Policy */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Priority Breakdown */}
              <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-bold text-slate-900 text-sm tracking-tight flex items-center justify-between">
                  <span>Tickets by Priority</span>
                  <span className="text-xs text-slate-400 font-normal">Active count</span>
                </h3>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-rose-50/60 border border-rose-100">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
                      <span className="text-xs font-semibold text-rose-900">Urgent</span>
                    </div>
                    <span className="font-bold text-sm text-rose-700">{stats.priorityBreakdown.urgent}</span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50/60 border border-amber-100">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <span className="text-xs font-semibold text-amber-900">Medium</span>
                    </div>
                    <span className="font-bold text-sm text-amber-700">{stats.priorityBreakdown.medium}</span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                      <span className="text-xs font-semibold text-slate-700">Low</span>
                    </div>
                    <span className="font-bold text-sm text-slate-800">{stats.priorityBreakdown.low}</span>
                  </div>
                </div>
              </div>

              {/* SLA Policy Summary */}
              <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-slate-900 text-sm tracking-tight flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-indigo-600" />
                      <span>Arvo Systems SLA Policy Rules</span>
                    </h3>
                    <span className="text-xs bg-indigo-50 text-indigo-700 font-medium px-2 py-0.5 rounded-full border border-indigo-100">
                      Working Hours Only
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-xs font-bold text-rose-700 block">URGENT</span>
                      <p className="text-xs text-slate-600 mt-1">
                        First response in <strong className="text-slate-900">2 working hrs</strong>.
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Resolution by <strong className="text-slate-900">same working day</strong> (6:30 PM).
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-xs font-bold text-amber-700 block">MEDIUM</span>
                      <p className="text-xs text-slate-600 mt-1">
                        First response in <strong className="text-slate-900">4.5 working hrs</strong>.
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Resolution within <strong className="text-slate-900">3 working days</strong>.
                      </p>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                      <span className="text-xs font-bold text-slate-700 block">LOW</span>
                      <p className="text-xs text-slate-600 mt-1">
                        First response in <strong className="text-slate-900">1 working day</strong>.
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Resolution within <strong className="text-slate-900">5 working days</strong>.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>9 Support Agents handling ~40 tickets daily</span>
                  <Link to="/tickets" className="text-brand-600 hover:text-brand-700 font-medium inline-flex items-center gap-1">
                    View active queue <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Bottom Section: Recent Audit Activity Stream */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-brand-600" />
                  <h3 className="font-bold text-slate-900 text-sm">Recent Support Activities</h3>
                </div>
                <span className="text-xs text-slate-400 font-mono">Immutable Audit Trail (INC-0318)</span>
              </div>

              <div className="divide-y divide-slate-100">
                {stats.recentActivities.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-400">No activity recorded yet.</div>
                ) : (
                  stats.recentActivities.map((act) => (
                    <div key={act.id} className="p-4 hover:bg-slate-50/80 transition flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800">{act.actorName}</span>
                          <span className="text-slate-400 text-xs">·</span>
                          <span className="text-xs text-slate-600">{act.details}</span>
                        </div>
                        {act.ticket && (
                          <div className="flex items-center gap-2 text-xs">
                            <Link
                              to={`/tickets/${act.ticket.id}`}
                              className="font-mono text-brand-600 hover:underline font-semibold"
                            >
                              {act.ticket.id}
                            </Link>
                            <span className="text-slate-600 truncate max-w-md">{act.ticket.subject}</span>
                            <PriorityBadge priority={act.ticket.priority} size="sm" />
                            <StatusBadge status={act.ticket.status} size="sm" />
                          </div>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 shrink-0 font-mono">
                        {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
};
