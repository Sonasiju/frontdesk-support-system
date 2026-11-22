import { Response } from 'express';
import { TicketStatus, Priority } from '@prisma/client';
import { prisma } from '../prisma';
import { AuthenticatedRequest } from '../middleware/auth';

export class DashboardController {
  static async getStats(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const now = new Date();

      // Aggregate ticket statuses
      const [
        totalTickets,
        openTickets,
        inProgressTickets,
        waitingTickets,
        resolvedTickets,
        closedTickets,
        urgentTickets,
        mediumTickets,
        lowTickets,
        activeTickets,
        recentActivities,
      ] = await Promise.all([
        prisma.ticket.count(),
        prisma.ticket.count({ where: { status: TicketStatus.OPEN } }),
        prisma.ticket.count({ where: { status: TicketStatus.IN_PROGRESS } }),
        prisma.ticket.count({ where: { status: TicketStatus.WAITING_FOR_CUSTOMER } }),
        prisma.ticket.count({ where: { status: TicketStatus.RESOLVED } }),
        prisma.ticket.count({ where: { status: TicketStatus.CLOSED } }),
        prisma.ticket.count({ where: { priority: Priority.URGENT } }),
        prisma.ticket.count({ where: { priority: Priority.MEDIUM } }),
        prisma.ticket.count({ where: { priority: Priority.LOW } }),
        prisma.ticket.findMany({
          where: {
            status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS] },
          },
          select: {
            id: true,
            status: true,
            firstResponseAt: true,
            slaFirstResponseDeadline: true,
            slaResolutionDeadline: true,
          },
        }),
        prisma.ticketActivity.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            ticket: {
              select: { id: true, subject: true, priority: true, status: true },
            },
          },
        }),
      ]);

      // Calculate real-time overdue tickets
      let overdueCount = 0;
      for (const t of activeTickets) {
        const isResponseOverdue = !t.firstResponseAt && now > t.slaFirstResponseDeadline;
        const isResolutionOverdue = now > t.slaResolutionDeadline;
        if (isResponseOverdue || isResolutionOverdue) {
          overdueCount++;
        }
      }

      const stats = {
        totalTickets,
        openTickets,
        inProgressTickets,
        waitingTickets,
        resolvedTickets,
        closedTickets,
        overdueTickets: overdueCount,
        priorityBreakdown: {
          urgent: urgentTickets,
          medium: mediumTickets,
          low: lowTickets,
        },
        recentActivities,
      };

      res.json({ stats });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch dashboard stats.' });
    }
  }
}
