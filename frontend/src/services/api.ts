import axios from 'axios';
import { User, Ticket, Message, TicketActivity, DashboardStats, Priority, TicketStatus, MessageType } from '../types';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Authorization Bearer token automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('frontdesk_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 unauthenticated
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('frontdesk_token');
        localStorage.removeItem('frontdesk_user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: async (email: string, password: string): Promise<{ token: string; user: User }> => {
    const res = await api.post('/auth/login', { email, password });
    return res.data;
  },
  getMe: async (): Promise<{ user: User }> => {
    const res = await api.get('/auth/me');
    return res.data;
  },
  listAgents: async (): Promise<{ agents: User[] }> => {
    const res = await api.get('/auth/agents');
    return res.data;
  },
};

export const dashboardApi = {
  getStats: async (): Promise<{ stats: DashboardStats }> => {
    const res = await api.get('/dashboard/stats');
    return res.data;
  },
};

export const ticketsApi = {
  listTickets: async (params?: {
    priority?: Priority;
    status?: TicketStatus;
    assignedToId?: string;
    search?: string;
    myTicketsOnly?: boolean;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }): Promise<{ tickets: Ticket[] }> => {
    const res = await api.get('/tickets', { params });
    return res.data;
  },
  getTicket: async (id: string): Promise<{ ticket: Ticket }> => {
    const res = await api.get(`/tickets/${id}`);
    return res.data;
  },
  createTicket: async (data: {
    customerName: string;
    customerEmail: string;
    subject: string;
    description: string;
    priority: Priority;
  }): Promise<{ ticket: Ticket }> => {
    const res = await api.post('/tickets', data);
    return res.data;
  },
  claimTicket: async (id: string): Promise<{ message: string; ticket: Ticket }> => {
    const res = await api.post(`/tickets/${id}/claim`);
    return res.data;
  },
  updateStatus: async (id: string, status: TicketStatus): Promise<{ ticket: Ticket }> => {
    const res = await api.patch(`/tickets/${id}/status`, { status });
    return res.data;
  },
  updatePriority: async (id: string, priority: Priority): Promise<{ ticket: Ticket }> => {
    const res = await api.patch(`/tickets/${id}/priority`, { priority });
    return res.data;
  },
  reopenTicket: async (id: string): Promise<{ message: string; ticket: Ticket }> => {
    const res = await api.post(`/tickets/${id}/reopen`);
    return res.data;
  },
};

export const messagesApi = {
  getMessages: async (ticketId: string): Promise<{ messages: Message[] }> => {
    const res = await api.get(`/tickets/${ticketId}/messages`);
    return res.data;
  },
  createMessage: async (
    ticketId: string,
    data: { content: string; type: MessageType }
  ): Promise<{ message: Message }> => {
    const res = await api.post(`/tickets/${ticketId}/messages`, data);
    return res.data;
  },
  simulateCustomerReply: async (
    ticketId: string,
    data: { content: string; customerName?: string }
  ): Promise<{ message: Message; notification: string }> => {
    const res = await api.post(`/public/tickets/${ticketId}/reply`, data);
    return res.data;
  },
};

export const activitiesApi = {
  getActivities: async (ticketId: string): Promise<{ activities: TicketActivity[] }> => {
    const res = await api.get(`/tickets/${ticketId}/activities`);
    return res.data;
  },
};

export default api;
