import { Router } from 'express';
import { AuthController } from '../controllers/authController';
import { TicketController } from '../controllers/ticketController';
import { MessageController } from '../controllers/messageController';
import { ActivityController } from '../controllers/activityController';
import { DashboardController } from '../controllers/dashboardController';
import { authenticateAgent } from '../middleware/auth';
import { TicketService } from '../services/ticketService';

const router = Router();

// --- Auth Routes ---
router.post('/auth/login', AuthController.login);
router.get('/auth/me', authenticateAgent, AuthController.me);
router.get('/auth/agents', authenticateAgent, AuthController.listAgents);

// --- Dashboard Routes ---
router.get('/dashboard/stats', authenticateAgent, DashboardController.getStats);

// --- Ticket Management Routes ---
router.get('/tickets', authenticateAgent, TicketController.listTickets);
router.post('/tickets', authenticateAgent, TicketController.createTicket);
router.get('/tickets/:id', authenticateAgent, TicketController.getTicket);
router.patch('/tickets/:id/status', authenticateAgent, TicketController.updateStatus);
router.patch('/tickets/:id/priority', authenticateAgent, TicketController.updatePriority);
router.post('/tickets/:id/claim', authenticateAgent, TicketController.claimTicket);
router.post('/tickets/:id/reopen', authenticateAgent, TicketController.reopenTicket);

// --- Messages Routes (Agent & Audit Protected) ---
router.get('/tickets/:id/messages', authenticateAgent, MessageController.getMessagesForAgent);
router.post('/tickets/:id/messages', authenticateAgent, MessageController.createAgentMessage);

// --- Activity Audit Log ---
router.get('/tickets/:id/activities', authenticateAgent, ActivityController.getActivities);

// --- Public Customer Endpoints (Guaranteed Zero Private Notes) ---
router.get('/public/tickets/:id', MessageController.getPublicTicket);
router.post('/public/tickets/:id/reply', MessageController.simulateCustomerReply);

// --- Scheduled Inactivity Auto-Close Trigger ---
router.post('/cron/auto-close', async (_req, res) => {
  try {
    const closedCount = await TicketService.autoCloseStaleTickets();
    res.json({ message: `Auto-close routine executed. ${closedCount} stale tickets closed.`, closedCount });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Auto-close routine failed.' });
  }
});

export default router;
