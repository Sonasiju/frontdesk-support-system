import { Response } from 'express';
import { Priority, TicketStatus, Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { AuthenticatedRequest } from '../middleware/auth';
import { TicketService } from '../services/ticketService';

export class TicketController {
  static async listTickets(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { priority, status, assignedToId, search, myTicketsOnly, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;

      const where: Prisma.TicketWhereInput = {};

      if (priority && typeof priority === 'string') {
        where.priority = priority as Priority;
      }

      if (status && typeof status === 'string') {
        where.status = status as TicketStatus;
      }

      if (assignedToId && typeof assignedToId === 'string') {
        where.assignedToId = assignedToId === 'unassigned' ? null : assignedToId;
      }

      if (myTicketsOnly === 'true' && req.user) {
        where.assignedToId = req.user.id;
      }

      if (search && typeof search === 'string') {
        where.OR = [
          { id: { contains: search, mode: 'insensitive' } },
          { subject: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { customerName: { contains: search, mode: 'insensitive' } },
          { customerEmail: { contains: search, mode: 'insensitive' } },
        ];
      }

      const orderBy: Prisma.TicketOrderByWithRelationInput = {};
      if (sortBy === 'priority') {
        orderBy.priority = sortOrder === 'asc' ? 'asc' : 'desc';
      } else if (sortBy === 'slaFirstResponseDeadline') {
        orderBy.slaFirstResponseDeadline = sortOrder === 'asc' ? 'asc' : 'desc';
      } else if (sortBy === 'slaResolutionDeadline') {
        orderBy.slaResolutionDeadline = sortOrder === 'asc' ? 'asc' : 'desc';
      } else {
        orderBy.createdAt = sortOrder === 'asc' ? 'asc' : 'desc';
      }

      const tickets = await prisma.ticket.findMany({
        where,
        orderBy,
        include: {
          assignedTo: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { messages: true },
          },
        },
      });

      res.json({ tickets });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to list tickets.' });
    }
  }

  static async getTicket(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticket = await prisma.ticket.findUnique({
        where: { id },
        include: {
          assignedTo: {
            select: { id: true, name: true, email: true },
          },
          _count: {
            select: { messages: true, activities: true },
          },
        },
      });

      if (!ticket) {
        res.status(404).json({ error: `Ticket ${id} not found.` });
        return;
      }

      res.json({ ticket });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to get ticket.' });
    }
  }

  static async createTicket(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { customerName, customerEmail, subject, description, priority } = req.body;

      if (!customerName || !customerEmail || !subject || !description) {
        res.status(400).json({ error: 'Customer name, email, subject, and description are required.' });
        return;
      }

      const ticket = await TicketService.createTicket({
        customerName,
        customerEmail,
        subject,
        description,
        priority: priority as Priority,
        actorId: req.user?.id,
        actorName: req.user?.name || customerName,
      });

      res.status(201).json({ ticket });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to create ticket.' });
    }
  }

  static async claimTicket(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required to claim a ticket.' });
        return;
      }

      const ticket = await TicketService.claimTicket(id, req.user.id, req.user.name);
      res.json({
        message: `Ticket ${id} claimed successfully by ${req.user.name}.`,
        ticket,
      });
    } catch (error: any) {
      const status = error.statusCode || 500;
      res.status(status).json({ error: error.message || 'Failed to claim ticket.' });
    }
  }

  static async updateStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status || !Object.values(TicketStatus).includes(status)) {
        res.status(400).json({ error: 'Valid status is required.' });
        return;
      }

      const ticket = await TicketService.updateStatus(
        id,
        status as TicketStatus,
        req.user?.id || 'agent',
        req.user?.name || 'Support Agent'
      );

      res.json({ ticket });
    } catch (error: any) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({ error: error.message || 'Failed to update ticket status.' });
    }
  }

  static async updatePriority(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { priority } = req.body;

      if (!priority || !Object.values(Priority).includes(priority)) {
        res.status(400).json({ error: 'Valid priority is required (URGENT, MEDIUM, LOW).' });
        return;
      }

      const ticket = await TicketService.updatePriority(
        id,
        priority as Priority,
        req.user?.id || 'agent',
        req.user?.name || 'Support Agent'
      );

      res.json({ ticket });
    } catch (error: any) {
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({ error: error.message || 'Failed to update priority.' });
    }
  }

  static async reopenTicket(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const ticket = await TicketService.reopenTicket(
        id,
        req.user?.id || 'agent',
        req.user?.name || 'Support Agent'
      );

      res.json({
        message: 'Ticket reopened successfully within allowed 5-working-day window.',
        ticket,
      });
    } catch (error: any) {
      const statusCode = error.statusCode || 400;
      res.status(statusCode).json({ error: error.message || 'Failed to reopen ticket.' });
    }
  }
}
