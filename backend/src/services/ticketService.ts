import { Priority, TicketStatus, Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import {
  calculateInitialSLADeadlines,
  calculateEscalatedUrgentSLADeadlines,
  freezeSLARemainingMinutes,
  resumeSLADeadlines,
  canReopenTicket,
  shouldAutoCloseTicket,
  calculateWorkingMinutesBetween,
  formatDateKey,
} from '../utils/slaCalculator';
import { AuditService } from './auditService';

export class TicketConflictError extends Error {
  statusCode = 409;
  constructor(message: string) {
    super(message);
    this.name = 'TicketConflictError';
  }
}

export class TicketValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = 'TicketValidationError';
  }
}

export class TicketNotFoundError extends Error {
  statusCode = 404;
  constructor(message: string) {
    super(message);
    this.name = 'TicketNotFoundError';
  }
}

export class TicketService {
  /**
   * Helper to load all configured holidays into a Set<string> of YYYY-MM-DD
   */
  static async getHolidaySet(): Promise<Set<string>> {
    const holidays = await prisma.holiday.findMany();
    const set = new Set<string>();
    for (const h of holidays) {
      set.add(formatDateKey(h.date));
    }
    return set;
  }

  /**
   * Generates a unique sequential ticket ID e.g. TICK-1042
   */
  static async generateTicketId(): Promise<string> {
    const count = await prisma.ticket.count();
    const nextNum = 1000 + count + 1;
    return `TICK-${nextNum}`;
  }

  /**
   * Creates a new ticket and schedules its SLA deadlines.
   */
  static async createTicket(params: {
    customerName: string;
    customerEmail: string;
    subject: string;
    description: string;
    priority?: Priority;
    actorId?: string;
    actorName?: string;
  }) {
    const holidays = await this.getHolidaySet();
    const priority = params.priority || Priority.MEDIUM;
    const now = new Date();
    const ticketId = await this.generateTicketId();

    const { slaFirstResponseDeadline, slaResolutionDeadline } = calculateInitialSLADeadlines(
      priority,
      now,
      holidays
    );

    const ticket = await prisma.ticket.create({
      data: {
        id: ticketId,
        customerName: params.customerName.trim(),
        customerEmail: params.customerEmail.trim().toLowerCase(),
        subject: params.subject.trim(),
        description: params.description.trim(),
        priority,
        status: TicketStatus.OPEN,
        slaFirstResponseDeadline,
        slaResolutionDeadline,
      },
      include: {
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    await AuditService.log({
      ticketId: ticket.id,
      actorId: params.actorId || null,
      actorName: params.actorName || params.customerName,
      action: 'TICKET_CREATED',
      details: `Ticket ${ticket.id} created with ${priority} priority.`,
      metadata: {
        priority,
        slaFirstResponseDeadline: slaFirstResponseDeadline.toISOString(),
        slaResolutionDeadline: slaResolutionDeadline.toISOString(),
      },
    });

    return ticket;
  }

  /**
   * Claim ticket atomically (Solves INC-0291).
   * Enforced at database level via conditional atomic UPDATE query.
   */
  static async claimTicket(ticketId: string, agentId: string, agentName: string) {
    const updated = await prisma.ticket.updateMany({
      where: {
        id: ticketId,
        assignedToId: null,
      },
      data: {
        assignedToId: agentId,
        status: TicketStatus.IN_PROGRESS,
      },
    });

    if (updated.count === 0) {
      // Check why update failed
      const existing = await prisma.ticket.findUnique({
        where: { id: ticketId },
        include: { assignedTo: true },
      });

      if (!existing) {
        throw new TicketNotFoundError(`Ticket ${ticketId} not found.`);
      }

      if (existing.assignedToId === agentId) {
        return existing; // Already claimed by this agent
      }

      const assignedAgentName = existing.assignedTo?.name || 'another agent';
      throw new TicketConflictError(
        `Ticket is already assigned to ${assignedAgentName}. Claim conflict prevented.`
      );
    }

    // Successfully claimed atomically
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { assignedTo: { select: { id: true, name: true, email: true } } },
    });

    await AuditService.log({
      ticketId,
      actorId: agentId,
      actorName: agentName,
      action: 'TICKET_ASSIGNED',
      details: `Ticket claimed by agent ${agentName}. Status changed to IN_PROGRESS.`,
      metadata: { assignedToId: agentId, assignedToName: agentName },
    });

    return ticket;
  }

  /**
   * Update status with accurate SLA pause/resume and resolution handling.
   */
  static async updateStatus(ticketId: string, newStatus: TicketStatus, actorId: string, actorName: string) {
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new TicketNotFoundError(`Ticket ${ticketId} not found.`);

    if (ticket.status === newStatus) return ticket;

    const holidays = await this.getHolidaySet();
    const now = new Date();
    const oldStatus = ticket.status;

    let updateData: Prisma.TicketUpdateInput = {
      status: newStatus,
    };

    // 1. Entering WAITING_FOR_CUSTOMER: Pause SLA accumulation
    if (newStatus === TicketStatus.WAITING_FOR_CUSTOMER) {
      const { remainingFirstResponseMinutes, remainingResolutionMinutes } = freezeSLARemainingMinutes(
        {
          slaFirstResponseDeadline: ticket.slaFirstResponseDeadline,
          slaResolutionDeadline: ticket.slaResolutionDeadline,
          firstResponseAt: ticket.firstResponseAt,
        },
        now,
        holidays
      );

      updateData = {
        ...updateData,
        waitingStartedAt: now,
        preservedRemainingFirstResponseMinutes: remainingFirstResponseMinutes,
        preservedRemainingResolutionMinutes: remainingResolutionMinutes,
      };

      await AuditService.log({
        ticketId,
        actorId,
        actorName,
        action: 'WAITING_CUSTOMER_STARTED',
        details: `Ticket placed in WAITING_FOR_CUSTOMER. SLA accumulation paused.`,
        metadata: {
          remainingFirstResponseMinutes,
          remainingResolutionMinutes,
        },
      });
    }

    // 2. Resuming from WAITING_FOR_CUSTOMER: Resume SLA accumulation
    if (oldStatus === TicketStatus.WAITING_FOR_CUSTOMER && newStatus !== TicketStatus.WAITING_FOR_CUSTOMER) {
      let waitingWorkingMins = 0;
      if (ticket.waitingStartedAt) {
        waitingWorkingMins = calculateWorkingMinutesBetween(ticket.waitingStartedAt, now, holidays);
      }

      const { slaFirstResponseDeadline, slaResolutionDeadline } = resumeSLADeadlines(
        ticket.preservedRemainingFirstResponseMinutes,
        ticket.preservedRemainingResolutionMinutes ?? 0,
        now,
        holidays
      );

      updateData = {
        ...updateData,
        waitingStartedAt: null,
        totalWaitingMinutes: ticket.totalWaitingMinutes + waitingWorkingMins,
        slaFirstResponseDeadline,
        slaResolutionDeadline,
        preservedRemainingFirstResponseMinutes: null,
        preservedRemainingResolutionMinutes: null,
      };

      await AuditService.log({
        ticketId,
        actorId,
        actorName,
        action: 'WAITING_CUSTOMER_ENDED',
        details: `Customer replied or status resumed. SLA clock resumed with preserved remaining time.`,
        metadata: {
          waitingWorkingMinutesAdded: waitingWorkingMins,
          newFirstResponseDeadline: slaFirstResponseDeadline.toISOString(),
          newResolutionDeadline: slaResolutionDeadline.toISOString(),
        },
      });
    }

    // 3. Marking RESOLVED
    if (newStatus === TicketStatus.RESOLVED) {
      updateData.resolvedAt = now;
      await AuditService.log({
        ticketId,
        actorId,
        actorName,
        action: 'TICKET_RESOLVED',
        details: `Ticket marked as RESOLVED by ${actorName}.`,
        metadata: { resolvedAt: now.toISOString() },
      });
    }

    // 4. Marking CLOSED
    if (newStatus === TicketStatus.CLOSED) {
      updateData.closedAt = now;
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id: ticketId },
      data: updateData,
      include: { assignedTo: { select: { id: true, name: true, email: true } } },
    });

    await AuditService.log({
      ticketId,
      actorId,
      actorName,
      action: 'STATUS_CHANGED',
      details: `Ticket status updated from ${oldStatus} to ${newStatus}.`,
      metadata: { oldStatus, newStatus },
    });

    return updatedTicket;
  }

  /**
   * Update priority with explicit handling for URGENT escalation.
   */
  static async updatePriority(ticketId: string, newPriority: Priority, actorId: string, actorName: string) {
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new TicketNotFoundError(`Ticket ${ticketId} not found.`);

    if (ticket.priority === newPriority) return ticket;

    const holidays = await this.getHolidaySet();
    const now = new Date();
    const oldPriority = ticket.priority;
    const oldDeadlines = {
      slaFirstResponseDeadline: ticket.slaFirstResponseDeadline.toISOString(),
      slaResolutionDeadline: ticket.slaResolutionDeadline.toISOString(),
    };

    let newFirstResponseDeadline = ticket.slaFirstResponseDeadline;
    let newResolutionDeadline = ticket.slaResolutionDeadline;

    if (newPriority === Priority.URGENT) {
      // Adjustment 1: If no first response exists, fresh 2-working-hour deadline from escalation time.
      // Set resolution deadline to end of applicable working day.
      const escalated = calculateEscalatedUrgentSLADeadlines(
        now,
        !!ticket.firstResponseAt,
        ticket.slaFirstResponseDeadline,
        holidays
      );
      newFirstResponseDeadline = escalated.slaFirstResponseDeadline;
      newResolutionDeadline = escalated.slaResolutionDeadline;
    } else {
      // Recalculate based on new priority
      const recalculated = calculateInitialSLADeadlines(newPriority, ticket.createdAt, holidays);
      newFirstResponseDeadline = recalculated.slaFirstResponseDeadline;
      newResolutionDeadline = recalculated.slaResolutionDeadline;
    }

    const updated = await prisma.ticket.update({
      where: { id: ticketId },
      data: {
        priority: newPriority,
        slaFirstResponseDeadline: newFirstResponseDeadline,
        slaResolutionDeadline: newResolutionDeadline,
      },
      include: { assignedTo: { select: { id: true, name: true, email: true } } },
    });

    const newDeadlines = {
      slaFirstResponseDeadline: newFirstResponseDeadline.toISOString(),
      slaResolutionDeadline: newResolutionDeadline.toISOString(),
    };

    // Immutable audit log recording old and new SLA deadlines
    await AuditService.log({
      ticketId,
      actorId,
      actorName,
      action: 'PRIORITY_CHANGED',
      details: `Priority changed from ${oldPriority} to ${newPriority}. SLA deadlines recalculated.`,
      metadata: {
        oldPriority,
        newPriority,
        oldDeadlines,
        newDeadlines,
      },
    });

    return updated;
  }

  /**
   * Reopen a resolved ticket within 5 working days (Section 3 meeting rule).
   */
  static async reopenTicket(ticketId: string, actorId: string, actorName: string) {
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new TicketNotFoundError(`Ticket ${ticketId} not found.`);

    if (ticket.status !== TicketStatus.RESOLVED) {
      throw new TicketValidationError(`Only RESOLVED tickets can be reopened. Current status: ${ticket.status}.`);
    }

    if (!ticket.resolvedAt) {
      throw new TicketValidationError(`Ticket does not have a recorded resolution timestamp.`);
    }

    const holidays = await this.getHolidaySet();
    const now = new Date();
    const allowed = canReopenTicket(ticket.resolvedAt, now, holidays);

    if (!allowed) {
      throw new TicketValidationError(
        'Cannot reopen ticket. More than 5 working days have elapsed since resolution. A new ticket must be created.'
      );
    }

    const updated = await prisma.ticket.update({
      where: { id: ticketId },
      data: {
        status: TicketStatus.IN_PROGRESS,
        resolvedAt: null,
      },
      include: { assignedTo: { select: { id: true, name: true, email: true } } },
    });

    await AuditService.log({
      ticketId,
      actorId,
      actorName,
      action: 'TICKET_REOPENED',
      details: `Ticket reopened within 5-working-day window. Status changed to IN_PROGRESS.`,
      metadata: { reopenedAt: now.toISOString() },
    });

    return updated;
  }

  /**
   * Auto-closes tickets in WAITING_FOR_CUSTOMER if inactive for > 5 working days.
   * Uses separate CLOSED status (Adjustment 2).
   */
  static async autoCloseStaleTickets(): Promise<number> {
    const holidays = await this.getHolidaySet();
    const now = new Date();

    const waitingTickets = await prisma.ticket.findMany({
      where: {
        status: TicketStatus.WAITING_FOR_CUSTOMER,
        waitingStartedAt: { not: null },
      },
    });

    let closedCount = 0;

    for (const ticket of waitingTickets) {
      if (ticket.waitingStartedAt && shouldAutoCloseTicket(ticket.waitingStartedAt, now, holidays)) {
        await prisma.ticket.update({
          where: { id: ticket.id },
          data: {
            status: TicketStatus.CLOSED,
            closedAt: now,
          },
        });

        await AuditService.log({
          ticketId: ticket.id,
          actorName: 'System Automation',
          action: 'AUTO_CLOSED_INACTIVITY',
          details: `Ticket automatically CLOSED due to customer inactivity (> 5 working days without reply).`,
          metadata: {
            waitingStartedAt: ticket.waitingStartedAt.toISOString(),
            closedAt: now.toISOString(),
          },
        });

        closedCount++;
      }
    }

    return closedCount;
  }
}
