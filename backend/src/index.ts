import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import apiRouter from './routes/api';
import { TicketService } from './services/ticketService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable Cross-Origin Resource Sharing
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
}));

app.use(express.json());

// Health Check for Render / Cloud monitors
app.get('/health', (_req, res) => {
  res.json({
    status: 'healthy',
    service: 'Frontdesk API',
    company: 'Arvo Systems',
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use('/api', apiRouter);

// Periodic background job for auto-closing tickets inactive for >5 working days
// Runs every 10 minutes in production
setInterval(async () => {
  try {
    const closed = await TicketService.autoCloseStaleTickets();
    if (closed > 0) {
      console.log(`[Scheduled Automation] Auto-closed ${closed} stale tickets.`);
    }
  } catch (err) {
    console.error('[Scheduled Automation] Error in auto-close loop:', err);
  }
}, 10 * 60 * 1000);

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`🚀 Frontdesk API server running on port ${PORT}`);
    console.log(`📍 Health check available at http://localhost:${PORT}/health`);
  });
}

export default app;
