import { MessageType, SenderType, TicketStatus } from '@prisma/client';
import { prisma } from '../prisma';
import { AuditService } from './auditService';
import { TicketService } from './ticketService';

export class MessageService {
  /**
   * Post a message on a ticket (PUBLIC_REPLY or PRIVATE_NOTE).
   * Enforces INC-0304 security specifications.
   */
  static async createMessage(params: {
    ticketId: string;
    senderId?: string;
    senderName: string;
    senderType: SenderType;
    type: MessageType;
    content: string;
  }) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: params.ticketId },
    });

    if (!ticket) {
      throw new Error(`Ticket ${params.ticketId} not found.`);
    }

    const message = await prisma.message.create({
      data: {
        ticketId: params.ticketId,
        senderId: params.senderId || null,
        senderName: params.senderName,
        senderType: params.senderType,
        type: params.type,
        content: params.content.trim(),
      },
    });

    // 1. If this is a PUBLIC_REPLY from an agent, and no first response has occurred yet:
    // Mark firstResponseAt on the ticket.
    if (params.type === MessageType.PUBLIC_REPLY && params.senderType === SenderType.AGENT && !ticket.firstResponseAt) {
      const now = new Date();
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { firstResponseAt: now },
      });
    }

    // 2. If this is a message from a CUSTOMER and ticket was WAITING_FOR_CUSTOMER:
    // Resume ticket status to IN_PROGRESS and unpause SLA clock!
    if (params.senderType === SenderType.CUSTOMER && ticket.status === TicketStatus.WAITING_FOR_CUSTOMER) {
      await TicketService.updateStatus(
        ticket.id,
        TicketStatus.IN_PROGRESS,
        params.senderId || 'customer',
        params.senderName
      );
    }

    // 3. Log to immutable activity history
    if (params.type === MessageType.PUBLIC_REPLY) {
      await AuditService.log({
        ticketId: params.ticketId,
        actorId: params.senderId || null,
        actorName: params.senderName,
        action: 'PUBLIC_REPLY_SENT',
        details: `Public reply sent by ${params.senderName} (${params.senderType}).`,
        metadata: {
          messageId: message.id,
          senderType: params.senderType,
          snippet: message.content.substring(0, 100),
        },
      });
    } else {
      // PRIVATE_NOTE
      await AuditService.log({
        ticketId: params.ticketId,
        actorId: params.senderId || null,
        actorName: params.senderName,
        action: 'PRIVATE_NOTE_ADDED',
        details: `Private internal note added by ${params.senderName} (Visible to team only).`,
        metadata: {
          messageId: message.id,
          snippet: message.content.substring(0, 100),
        },
      });
    }

    return message;
  }

  /**
   * Internal Agent API: returns all messages, including private notes.
   */
  static async getMessagesForAgent(ticketId: string) {
    return prisma.message.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Public / Customer API: CRITICAL INC-0304 SECURITY FILTER.
   * Filters at the database query level to strictly return PUBLIC_REPLY only.
   * Private internal notes are never fetched or leaked.
   */
  static async getMessagesForCustomer(ticketId: string) {
    return prisma.message.findMany({
      where: {
        ticketId,
        type: MessageType.PUBLIC_REPLY, // Guaranteed DB-level isolation
      },
      select: {
        id: true,
        ticketId: true,
        senderName: true,
        senderType: true,
        type: true,
        content: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }
}
