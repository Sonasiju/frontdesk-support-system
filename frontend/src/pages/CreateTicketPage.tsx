import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ticketsApi } from '../services/api';
import { Priority } from '../types';
import { Header } from '../components/Header';
import { ArrowLeft, Clock, ShieldAlert, CheckCircle2 } from 'lucide-react';

export const CreateTicketPage: React.FC = () => {
  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !customerEmail || !subject || !description || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await ticketsApi.createTicket({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        subject: subject.trim(),
        description: description.trim(),
        priority,
      });

      navigate(`/tickets/${res.ticket.id}`);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to create ticket.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50">
      <Header
        title="Create Customer Support Ticket"
        subtitle="Log incoming customer inquiries or problems into the Frontdesk queue."
      />

      <main className="flex-1 p-8 max-w-4xl w-full mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to ticket list
          </Link>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Customer Name */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                className="w-full text-sm rounded-lg border border-slate-200 px-3.5 py-2.5 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </div>

            {/* Customer Email */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Customer Email <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="e.g. ramesh@example.com"
                className="w-full text-sm rounded-lg border border-slate-200 px-3.5 py-2.5 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
              />
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Subject <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Payment gateway returned HTTP 500 on checkout"
              className="w-full text-sm rounded-lg border border-slate-200 px-3.5 py-2.5 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {/* Priority Selection & Dynamic SLA Preview */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Severity / Priority <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
              <label
                className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
                  priority === 'URGENT'
                    ? 'border-rose-500 bg-rose-50/50'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-rose-700">URGENT</span>
                  <input
                    type="radio"
                    name="priority"
                    value="URGENT"
                    checked={priority === 'URGENT'}
                    onChange={() => setPriority('URGENT')}
                    className="text-rose-600 focus:ring-rose-500"
                  />
                </div>
                <div className="text-xs text-slate-500 mt-2 space-y-1">
                  <p>• Response: <strong>2 working hrs</strong></p>
                  <p>• Resolution: <strong>Same working day</strong></p>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
                  priority === 'MEDIUM'
                    ? 'border-amber-500 bg-amber-50/50'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-amber-700">MEDIUM</span>
                  <input
                    type="radio"
                    name="priority"
                    value="MEDIUM"
                    checked={priority === 'MEDIUM'}
                    onChange={() => setPriority('MEDIUM')}
                    className="text-amber-600 focus:ring-amber-500"
                  />
                </div>
                <div className="text-xs text-slate-500 mt-2 space-y-1">
                  <p>• Response: <strong>4.5 working hrs</strong></p>
                  <p>• Resolution: <strong>~3 working days</strong></p>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border-2 cursor-pointer transition flex flex-col justify-between ${
                  priority === 'LOW'
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-indigo-700">LOW</span>
                  <input
                    type="radio"
                    name="priority"
                    value="LOW"
                    checked={priority === 'LOW'}
                    onChange={() => setPriority('LOW')}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                <div className="text-xs text-slate-500 mt-2 space-y-1">
                  <p>• Response: <strong>1 working day</strong></p>
                  <p>• Resolution: <strong>~5 working days</strong></p>
                </div>
              </label>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Problem Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the problem, error messages, and customer impact in detail..."
              className="w-full text-sm rounded-lg border border-slate-200 p-3.5 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {/* Working Hours SLA Reminder */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3 text-xs text-slate-600">
            <Clock className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-800">Working Hours SLA Calculation Applied:</strong>
              <p className="mt-0.5">
                SLA clocks run Monday to Friday, 9:30 AM to 6:30 PM. Tickets logged outside working hours or on holidays
                will have their SLA countdown scheduled from the next active working period.
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Link
              to="/tickets"
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-sm font-semibold transition shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Creating Ticket...' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
