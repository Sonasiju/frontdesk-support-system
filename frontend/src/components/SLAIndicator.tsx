import React from 'react';
import { Ticket } from '../types';
import { Clock, AlertTriangle, CheckCircle2, PauseCircle } from 'lucide-react';

export const SLAIndicator: React.FC<{ ticket: Ticket; showDetails?: boolean }> = ({
  ticket,
  showDetails = false,
}) => {
  const now = new Date();
  const responseDeadline = new Date(ticket.slaFirstResponseDeadline);
  const resolutionDeadline = new Date(ticket.slaResolutionDeadline);

  if (ticket.status === 'WAITING_FOR_CUSTOMER') {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium">
        <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
        <span>SLA Paused</span>
        {showDetails && <span className="text-amber-600 font-normal">(Waiting on Customer)</span>}
      </div>
    );
  }

  if (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED') {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span>SLA Met</span>
      </div>
    );
  }

  // Active ticket: check first response and resolution
  const responseBreached = !ticket.firstResponseAt && now > responseDeadline;
  const resolutionBreached = now > resolutionDeadline;

  if (responseBreached || resolutionBreached) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
        <AlertTriangle className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
        <span>Overdue</span>
        {showDetails && (
          <span className="font-normal text-rose-600">
            ({responseBreached ? 'First response late' : 'Resolution late'})
          </span>
        )}
      </div>
    );
  }

  // On Track: calculate time until next deadline
  const nextDeadline = !ticket.firstResponseAt ? responseDeadline : resolutionDeadline;
  const diffMs = nextDeadline.getTime() - now.getTime();
  const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
  const diffMins = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium">
      <Clock className="w-3.5 h-3.5 text-indigo-600" />
      <span>On Track</span>
      {showDetails && (
        <span className="text-slate-500 font-mono">
          ({diffHours}h {diffMins}m left)
        </span>
      )}
    </div>
  );
};
