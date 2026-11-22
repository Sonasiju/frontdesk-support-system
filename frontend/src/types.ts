export type Role = 'AGENT' | 'ADMIN';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CUSTOMER' | 'RESOLVED' | 'CLOSED';
export type Priority = 'URGENT' | 'MEDIUM' | 'LOW';
export type MessageType = 'PUBLIC_REPLY' | 'PRIVATE_NOTE';
export type SenderType = 'AGENT' | 'CUSTOMER' | 'SYSTEM';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Ticket {
  id: string;
  ticketNumber: number;
  customerName: string;
  customerEmail: string;
  subject: string;
  description: string;
  priority: Priority;
  status: TicketStatus;
  assignedToId: string | null;
  assignedTo?: User | null;
  slaFirstResponseDeadline: string;
  slaResolutionDeadline: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  waitingStartedAt: string | null;
  totalWaitingMinutes: number;
  preservedRemainingFirstResponseMinutes?: number | null;
  preservedRemainingResolutionMinutes?: number | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    messages?: number;
    activities?: number;
  };
}

export interface Message {
  id: string;
  ticketId: string;
  senderId?: string | null;
  senderName: string;
  senderType: SenderType;
  type: MessageType;
  content: string;
  createdAt: string;
}

export interface TicketActivity {
  id: string;
  ticketId: string;
  actorId?: string | null;
  actorName: string;
  action: string;
  details: string;
  metadata?: any;
  createdAt: string;
  ticket?: {
    id: string;
    subject: string;
    priority: Priority;
    status: TicketStatus;
  };
}

export interface DashboardStats {
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  waitingTickets: number;
  resolvedTickets: number;
  closedTickets: number;
  overdueTickets: number;
  priorityBreakdown: {
    urgent: number;
    medium: number;
    low: number;
  };
  recentActivities: TicketActivity[];
}
