import { ActivityAction, Prisma } from '@prisma/client';
import { prisma } from '../prisma';

export interface LogActivityParams {
  ticketId: string;
  actorId?: string | null;
  actorName: string;
  action: ActivityAction;
  details: string;
  metadata?: Prisma.InputJsonValue;
}

export class AuditService {
  /**
   * Appends an immutable activity record to the ticket's audit log.
   */
  static async log(params: LogActivityParams) {
    return prisma.ticketActivity.create({
      data: {
        ticketId: params.ticketId,
        actorId: params.actorId || null,
        actorName: params.actorName,
        action: params.action,
        details: params.details,
        metadata: params.metadata || Prisma.JsonNull,
      },
    });
  }

  /**
   * Retrieves full chronological activity history for a ticket.
   */
  static async getActivities(ticketId: string) {
    return prisma.ticketActivity.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
    });
  }
}
