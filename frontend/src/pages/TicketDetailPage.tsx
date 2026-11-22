import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ticketsApi, messagesApi, activitiesApi } from '../services/api';
import { Ticket, Message, TicketActivity, Priority, TicketStatus, MessageType } from '../types';
import { useAuth } from '../context/AuthContext';
import { PriorityBadge, StatusBadge } from '../components/Badge';
import { SLAIndicator } from '../components/SLAIndicator';
import { CustomerSimulator } from '../components/CustomerSimulator';
import {
  ArrowLeft,
  UserCheck,
  Clock,
  Send,
  Lock,
  MessageSquare,
  Activity,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Calendar,
  AlertCircle,
} from 'lucide-react';

export const TicketDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activities, setActivities] = useState<TicketActivity[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Message composer state
  const [messageType, setMessageType] = useState<MessageType>('PUBLIC_REPLY');
  const [messageContent, setMessageContent] = useState<string>('');
  const [submittingMessage, setSubmittingMessage] = useState<boolean>(false);

  // Claim & Action states
  const [claiming, setClaiming] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const fetchTicketData = async () => {
    if (!id) return;
    try {
      setLoading(true);
      const [ticketRes, messagesRes, activitiesRes] = await Promise.all([
        ticketsApi.getTicket(id),
        messagesApi.getMessages(id),
        activitiesApi.getActivities(id),
      ]);
      setTicket(ticketRes.ticket);
      setMessages(messagesRes.messages);
      setActivities(activitiesRes.activities);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to load ticket details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTicketData();
  }, [id]);

  const handleClaimTicket = async () => {
    if (!id || claiming) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      setClaiming(true);
      const res = await ticketsApi.claimTicket(id);
      setActionSuccess(res.message);
      await fetchTicketData();
    } catch (err: any) {
      // Handles INC-0291 duplicate assignment conflict error from backend
      setActionError(
        err.response?.data?.error || 'Claim failed due to concurrency conflict.'
      );
    } finally {
      setClaiming(false);
    }
  };

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!id || !ticket) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      await ticketsApi.updateStatus(id, newStatus);
      setActionSuccess(`Status changed to ${newStatus}.`);
      await fetchTicketData();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to change status.');
    }
  };

  const handlePriorityChange = async (newPriority: Priority) => {
    if (!id || !ticket) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      await ticketsApi.updatePriority(id, newPriority);
      setActionSuccess(`Priority updated to ${newPriority}. SLA deadlines recalculated.`);
      await fetchTicketData();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to change priority.');
    }
  };

  const handleReopenTicket = async () => {
    if (!id) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await ticketsApi.reopenTicket(id);
      setActionSuccess(res.message);
      await fetchTicketData();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to reopen ticket.');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !messageContent.trim() || submittingMessage) return;

    setSubmittingMessage(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      await messagesApi.createMessage(id, {
        content: messageContent.trim(),
        type: messageType,
      });
      setMessageContent('');
      await fetchTicketData();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to post message.');
    } finally {
      setSubmittingMessage(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-slate-500">Loading ticket details...</p>
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="flex-1 p-8 max-w-4xl mx-auto min-h-screen flex flex-col justify-center items-center text-center">
        <AlertTriangle className="w-12 h-12 text-rose-500 mb-3" />
        <h2 className="text-xl font-bold text-slate-800">Error Loading Ticket</h2>
        <p className="text-sm text-slate-500 mt-1 max-w-md">{error || 'Ticket not found.'}</p>
        <Link
          to="/tickets"
          className="mt-4 px-4 py-2 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition"
        >
          Back to Tickets
        </Link>
      </div>
    );
  }

  const isAssignedToCurrentUser = ticket.assignedToId === user?.id;

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50 pb-16">
      {/* Top Breadcrumb & Action Bar */}
      <div className="bg-white border-b border-slate-200 px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/tickets"
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-brand-600 text-base">{ticket.id}</span>
                <PriorityBadge priority={ticket.priority} size="sm" />
                <StatusBadge status={ticket.status} size="sm" />
              </div>
              <h1 className="text-lg font-bold text-slate-900 mt-0.5 line-clamp-1">{ticket.subject}</h1>
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Atomic Claim Button (Fixes INC-0291) */}
            {!isAssignedToCurrentUser && (
              <button
                onClick={handleClaimTicket}
                disabled={claiming}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg shadow-sm transition disabled:opacity-50"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{claiming ? 'Claiming...' : 'Claim This Ticket'}</span>
              </button>
            )}

            {/* Reopen Button (if resolved and within 5 days) */}
            {ticket.status === 'RESOLVED' && (
              <button
                onClick={handleReopenTicket}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold rounded-lg transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reopen Ticket</span>
              </button>
            )}

            {/* Priority Selector */}
            <select
              value={ticket.priority}
              onChange={(e) => handlePriorityChange(e.target.value as Priority)}
              className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
            >
              <option value="URGENT">Priority: Urgent</option>
              <option value="MEDIUM">Priority: Medium</option>
              <option value="LOW">Priority: Low</option>
            </select>

            {/* Status Selector */}
            <select
              value={ticket.status}
              onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
              className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
            >
              <option value="OPEN">Status: Open</option>
              <option value="IN_PROGRESS">Status: In Progress</option>
              <option value="WAITING_FOR_CUSTOMER">Status: Waiting on Customer</option>
              <option value="RESOLVED">Status: Resolved</option>
              <option value="CLOSED">Status: Closed</option>
            </select>
          </div>
        </div>

        {/* Action Notice Toasts */}
        {actionError && (
          <div className="max-w-7xl mx-auto mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{actionError}</span>
          </div>
        )}
        {actionSuccess && (
          <div className="max-w-7xl mx-auto mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{actionSuccess}</span>
          </div>
        )}
      </div>

      <main className="max-w-7xl w-full mx-auto p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Columns: Details & Conversation Thread */}
        <div className="lg:col-span-2 space-y-6">
          {/* Customer Problem Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Customer Request
                </span>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">{ticket.customerName}</p>
                <p className="text-xs text-slate-400">{ticket.customerEmail}</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(ticket.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
            <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap bg-slate-50/70 p-4 rounded-lg border border-slate-100">
              {ticket.description}
            </div>
          </div>

          {/* Conversation Thread */}
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-brand-600" />
                <span>Conversation & Internal Notes</span>
              </h3>
              <span className="text-xs text-slate-400 font-mono">{messages.length} entries</span>
            </div>

            {messages.length === 0 ? (
              <div className="bg-white p-8 rounded-xl border border-slate-200 text-center text-sm text-slate-400">
                No replies or internal notes on this ticket yet.
              </div>
            ) : (
              messages.map((m) => {
                const isPrivate = m.type === 'PRIVATE_NOTE';
                const isCustomer = m.senderType === 'CUSTOMER';

                return (
                  <div
                    key={m.id}
                    className={`rounded-xl p-5 shadow-sm border transition ${
                      isPrivate
                        ? 'bg-amber-50/80 border-amber-300'
                        : isCustomer
                        ? 'bg-white border-slate-200'
                        : 'bg-indigo-50/50 border-indigo-200'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-100/80">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{m.senderName}</span>
                        <span className="text-slate-400 text-xs">·</span>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          {m.senderType}
                        </span>

                        {/* Critical INC-0304 Badge */}
                        {isPrivate ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded border border-amber-300">
                            <Lock className="w-3 h-3 text-amber-800" />
                            INTERNAL TEAM NOTE (NEVER SENT TO CUSTOMER)
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-blue-700 bg-blue-100/60 px-2 py-0.5 rounded">
                            Public Reply
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-400 font-mono">
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* Content */}
                    <p className={`text-sm leading-relaxed whitespace-pre-wrap ${isPrivate ? 'text-amber-950 font-medium' : 'text-slate-800'}`}>
                      {m.content}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* Message Composer (Public Reply vs Private Note) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMessageType('PUBLIC_REPLY')}
                className={`flex-1 py-3 px-4 flex items-center justify-center gap-2 transition ${
                  messageType === 'PUBLIC_REPLY'
                    ? 'bg-white text-brand-600 border-b-2 border-brand-600 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Public Reply to Customer</span>
              </button>

              <button
                type="button"
                onClick={() => setMessageType('PRIVATE_NOTE')}
                className={`flex-1 py-3 px-4 flex items-center justify-center gap-2 transition ${
                  messageType === 'PRIVATE_NOTE'
                    ? 'bg-amber-100/70 text-amber-900 border-b-2 border-amber-600 shadow-sm font-bold'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Lock className="w-3.5 h-3.5 text-amber-700" />
                <span>Private Team Note (Internal Only)</span>
              </button>
            </div>

            <form onSubmit={handleSendMessage} className="p-4 space-y-3">
              {messageType === 'PRIVATE_NOTE' ? (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    <strong>INC-0304 Guardrail:</strong> This note is strictly internal. It is never sent to the customer or exposed via public APIs.
                  </span>
                </div>
              ) : (
                <div className="text-xs text-slate-500">
                  Sending as <strong>{user?.name}</strong> to <strong>{ticket.customerEmail}</strong>.
                </div>
              )}

              <textarea
                rows={4}
                value={messageContent}
                onChange={(e) => setMessageContent(e.target.value)}
                placeholder={
                  messageType === 'PUBLIC_REPLY'
                    ? 'Type your public response to the customer...'
                    : 'Type a private internal note for the support team...'
                }
                className={`w-full text-sm rounded-lg border p-3 focus:outline-none focus:ring-1 ${
                  messageType === 'PRIVATE_NOTE'
                    ? 'border-amber-300 bg-amber-50/30 focus:border-amber-500 focus:ring-amber-500 text-amber-950'
                    : 'border-slate-200 bg-white focus:border-brand-500 focus:ring-brand-500 text-slate-900'
                }`}
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingMessage || !messageContent.trim()}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg text-white shadow-sm transition disabled:opacity-50 ${
                    messageType === 'PRIVATE_NOTE'
                      ? 'bg-amber-700 hover:bg-amber-800'
                      : 'bg-brand-600 hover:bg-brand-700'
                  }`}
                >
                  {messageType === 'PRIVATE_NOTE' ? <Lock className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{submittingMessage ? 'Posting...' : messageType === 'PRIVATE_NOTE' ? 'Save Private Note' : 'Send Public Reply'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Dev / QA Customer Reply Simulator */}
          <CustomerSimulator
            ticketId={ticket.id}
            customerName={ticket.customerName}
            isWaitingOnCustomer={ticket.status === 'WAITING_FOR_CUSTOMER'}
            onReplySent={fetchTicketData}
          />
        </div>

        {/* Right 1 Column: SLA Panel & Immutable Audit Trail */}
        <div className="space-y-6">
          {/* SLA Deadlines Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                Working Hours SLA Clock
              </span>
              <SLAIndicator ticket={ticket} showDetails={false} />
            </h3>

            <div className="space-y-3 text-xs">
              {/* First Response */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="font-semibold text-slate-500 block uppercase tracking-wider text-[10px]">
                  First Response SLA
                </span>
                <p className="font-bold text-slate-800 mt-1">
                  Due: {new Date(ticket.slaFirstResponseDeadline).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                </p>
                {ticket.firstResponseAt ? (
                  <span className="text-emerald-700 font-medium inline-flex items-center gap-1 mt-1">
                    <CheckCircle2 className="w-3 h-3" /> Met: {new Date(ticket.firstResponseAt).toLocaleTimeString()}
                  </span>
                ) : (
                  <span className="text-slate-500 text-[11px] block mt-0.5">Awaiting agent first response</span>
                )}
              </div>

              {/* Resolution SLA */}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <span className="font-semibold text-slate-500 block uppercase tracking-wider text-[10px]">
                  Resolution SLA
                </span>
                <p className="font-bold text-slate-800 mt-1">
                  Due: {new Date(ticket.slaResolutionDeadline).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                </p>
                {ticket.resolvedAt ? (
                  <span className="text-emerald-700 font-medium inline-flex items-center gap-1 mt-1">
                    <CheckCircle2 className="w-3 h-3" /> Resolved: {new Date(ticket.resolvedAt).toLocaleTimeString()}
                  </span>
                ) : (
                  <span className="text-slate-500 text-[11px] block mt-0.5">Active resolution timer</span>
                )}
              </div>

              {/* Waiting on Customer Pause Indicator */}
              {ticket.status === 'WAITING_FOR_CUSTOMER' && ticket.waitingStartedAt && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                  <span className="font-bold block text-amber-800">⏸ Timer Paused</span>
                  <p className="text-[11px] mt-0.5">
                    Waiting since {new Date(ticket.waitingStartedAt).toLocaleTimeString()}. Time spent waiting is excluded from SLA accumulation.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Ticket Metadata Card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-3 text-xs">
            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100">
              Ticket Metadata
            </h4>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Assigned Agent</span>
              <span className="font-semibold text-slate-800">
                {ticket.assignedTo ? ticket.assignedTo.name : 'Unassigned'}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Customer</span>
              <span className="font-semibold text-slate-800">{ticket.customerName}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Email</span>
              <span className="font-mono text-slate-700">{ticket.customerEmail}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Created</span>
              <span className="text-slate-700">{new Date(ticket.createdAt).toLocaleString()}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Last Updated</span>
              <span className="text-slate-700">{new Date(ticket.updatedAt).toLocaleString()}</span>
            </div>
          </div>

          {/* Immutable Audit Log (INC-0318) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Activity className="w-4 h-4 text-brand-600" />
                <span>Audit Trail</span>
              </h3>
              <span className="text-[10px] text-slate-400 font-mono">Append-Only Log</span>
            </div>

            <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
              {activities.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No activities logged.</p>
              ) : (
                activities.map((act) => (
                  <div key={act.id} className="text-xs space-y-1 pb-3 border-b border-slate-100 last:border-0">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">{act.actorName}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-slate-600">{act.details}</p>
                    {act.metadata && (
                      <pre className="text-[10px] bg-slate-50 p-1.5 rounded border border-slate-100 text-slate-600 overflow-x-auto font-mono">
                        {JSON.stringify(act.metadata, null, 2)}
                      </pre>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
