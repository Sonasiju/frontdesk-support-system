import React, { useState } from 'react';
import { messagesApi } from '../services/api';
import { FlaskConical, Send, CheckCircle2 } from 'lucide-react';

interface CustomerSimulatorProps {
  ticketId: string;
  customerName: string;
  isWaitingOnCustomer: boolean;
  onReplySent: () => void;
}

export const CustomerSimulator: React.FC<CustomerSimulatorProps> = ({
  ticketId,
  customerName,
  isWaitingOnCustomer,
  onReplySent,
}) => {
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleSimulateReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || submitting) return;

    setSubmitting(true);
    setSuccessNotice(null);

    try {
      const res = await messagesApi.simulateCustomerReply(ticketId, {
        customerName,
        content: content.trim(),
      });
      setContent('');
      setSuccessNotice(res.notification || 'Customer reply submitted! SLA clock has resumed.');
      onReplySent();
      setTimeout(() => setSuccessNotice(null), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to simulate customer reply.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border-2 border-dashed border-purple-200 bg-purple-50/50 p-4">
      {/* Explicit Dev / Sandbox Banner */}
      <div className="flex items-center justify-between pb-3 border-b border-purple-100">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
            <FlaskConical className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900">
              Dev / QA Sandbox Tool: Simulate Customer Reply
            </h4>
            <p className="text-xs text-purple-600">
              Test SLA unpausing and customer response workflows directly from this screen.
            </p>
          </div>
        </div>
        {isWaitingOnCustomer && (
          <span className="text-xs bg-amber-100 text-amber-800 font-medium px-2 py-0.5 rounded-full border border-amber-200">
            Waiting for {customerName}
          </span>
        )}
      </div>

      {successNotice && (
        <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{successNotice}</span>
        </div>
      )}

      <form onSubmit={handleSimulateReply} className="mt-3 space-y-2">
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={`Type a mock response as customer "${customerName}"... (e.g. "I have uploaded the requested logs and restarted the service.")`}
          className="w-full text-xs rounded-lg border border-purple-200 bg-white p-2.5 text-slate-800 placeholder-slate-400 focus:border-purple-500 focus:ring-1 focus:ring-purple-500 outline-none"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 transition shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Sending...' : 'Send Simulated Customer Reply'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
