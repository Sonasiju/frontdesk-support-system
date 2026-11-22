import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ticketsApi, authApi } from '../services/api';
import { Ticket, User, Priority, TicketStatus } from '../types';
import { Header } from '../components/Header';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { SLAIndicator } from '../components/SLAIndicator';
import {
  Search,
  Filter,
  ArrowUpDown,
  PlusCircle,
  Inbox,
  User as UserIcon,
  MessageSquare,
} from 'lucide-react';

export const TicketsPage: React.FC<{ filterMyTickets?: boolean }> = ({ filterMyTickets = false }) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [agents, setAgents] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [agentFilter, setAgentFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const params: any = {
        myTicketsOnly: filterMyTickets,
        sortBy,
        sortOrder,
      };
      if (search.trim()) params.search = search.trim();
      if (priorityFilter !== 'ALL') params.priority = priorityFilter as Priority;
      if (statusFilter !== 'ALL') params.status = statusFilter as TicketStatus;
      if (agentFilter !== 'ALL') params.assignedToId = agentFilter;

      const data = await ticketsApi.listTickets(params);
      setTickets(data.tickets);
    } catch (err: any) {
      console.error('Failed to fetch tickets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    authApi.listAgents().then((res) => setAgents(res.agents)).catch(() => {});
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [search, priorityFilter, statusFilter, agentFilter, sortBy, sortOrder, filterMyTickets]);

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50">
      <Header
        title={filterMyTickets ? 'My Assigned Tickets' : 'All Support Tickets'}
        subtitle={
          filterMyTickets
            ? 'Tickets currently assigned to your queue.'
            : 'Explore, filter, and assign tickets across the organization.'
        }
        actions={
          <Link
            to="/tickets/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-semibold transition shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            New Ticket
          </Link>
        }
      />

      <main className="flex-1 p-8 max-w-7xl w-full mx-auto space-y-6">
        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Input */}
            <div className="flex-1 relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket ID, customer name, email, or keywords..."
                className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </div>

            {/* Priority Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
              >
                <option value="ALL">All Priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="WAITING_FOR_CUSTOMER">Waiting on Customer</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
              </select>

              {/* Agent Filter (only on All Tickets) */}
              {!filterMyTickets && (
                <select
                  value={agentFilter}
                  onChange={(e) => setAgentFilter(e.target.value)}
                  className="text-sm rounded-lg border border-slate-200 px-3 py-2 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
                >
                  <option value="ALL">All Agents</option>
                  <option value="unassigned">Unassigned</option>
                  {agents.map((ag: User) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              )}

              {/* Sort By */}
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                title="Toggle sort direction"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span className="text-xs uppercase font-medium">{sortOrder}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tickets Table / List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-slate-400 space-y-3">
              <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm">Loading tickets...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="p-16 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <Inbox className="w-6 h-6" />
              </div>
              <h4 className="text-base font-semibold text-slate-800">No tickets found</h4>
              <p className="text-sm text-slate-500 max-w-sm mx-auto">
                No tickets match your search query or filter selection. Try adjusting your filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3.5">Ticket ID</th>
                    <th className="px-6 py-3.5">Subject & Customer</th>
                    <th className="px-6 py-3.5">Priority</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Assignee</th>
                    <th className="px-6 py-3.5">SLA Health</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.map((t: Ticket) => (
                    <tr key={t.id} className="hover:bg-slate-50/80 transition group">
                      {/* ID */}
                      <td className="px-6 py-4 font-mono font-bold text-brand-600">
                        <Link to={`/tickets/${t.id}`} className="hover:underline">
                          {t.id}
                        </Link>
                      </td>

                      {/* Subject & Customer */}
                      <td className="px-6 py-4 max-w-md">
                        <Link to={`/tickets/${t.id}`} className="font-semibold text-slate-900 group-hover:text-brand-600 block line-clamp-1">
                          {t.subject}
                        </Link>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                          <span className="font-medium text-slate-700">{t.customerName}</span>
                          <span>·</span>
                          <span className="text-slate-400">{t.customerEmail}</span>
                          {t._count?.messages ? (
                            <span className="inline-flex items-center gap-1 text-slate-400 ml-2">
                              <MessageSquare className="w-3 h-3" /> {t._count.messages}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* Priority */}
                      <td className="px-6 py-4">
                        <PriorityBadge priority={t.priority} />
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4">
                        <StatusBadge status={t.status} />
                      </td>

                      {/* Assignee */}
                      <td className="px-6 py-4">
                        {t.assignedTo ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-[10px] font-bold">
                              {t.assignedTo.name.slice(0, 2)}
                            </div>
                            <span className="text-xs text-slate-800 font-medium truncate max-w-[120px]">
                              {t.assignedTo.name}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            <UserIcon className="w-3 h-3" /> Unassigned
                          </span>
                        )}
                      </td>

                      {/* SLA Health */}
                      <td className="px-6 py-4">
                        <SLAIndicator ticket={t} showDetails={false} />
                      </td>

                      {/* Action */}
                      <td className="px-6 py-4 text-right">
                        <Link
                          to={`/tickets/${t.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-white hover:border-slate-300 text-slate-700 transition"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
