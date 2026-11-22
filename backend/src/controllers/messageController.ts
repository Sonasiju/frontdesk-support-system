import { Request, Response } from 'express';
import { MessageType, SenderType } from '@prisma/client';
import { AuthenticatedRequest } from '../middleware/auth';
import { MessageService } from '../services/messageService';

export class MessageController {
  /**
   * Internal Agent messages endpoint.
   * Returns both public replies and private internal notes.
   */
  static async getMessagesForAgent(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const messages = await MessageService.getMessagesForAgent(id);
      res.json({ messages });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch messages.' });
    }
  }

  /**
   * Internal Agent message posting.
   * Allows PUBLIC_REPLY or PRIVATE_NOTE.
   */
  static async createAgentMessage(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { content, type } = req.body;

      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Message content is required.' });
        return;
      }

      if (!type || !Object.values(MessageType).includes(type)) {
        res.status(400).json({ error: 'Valid message type required (PUBLIC_REPLY or PRIVATE_NOTE).' });
        return;
      }

      const message = await MessageService.createMessage({
        ticketId: id,
        senderId: req.user?.id,
        senderName: req.user?.name || 'Support Agent',
        senderType: SenderType.AGENT,
        type: type as MessageType,
        content: content.trim(),
      });

      res.status(201).json({ message });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to post message.' });
    }
  }

  /**
   * Customer / Public endpoint (INC-0304 SECURITY RULE).
   * STRICTLY returns PUBLIC_REPLY only. No private notes ever.
   */
  static async getPublicTicket(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const messages = await MessageService.getMessagesForCustomer(id);
      res.json({
        ticketId: id,
        messages,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load public ticket.' });
    }
  }

  /**
   * Customer reply simulator (Dev / QA sandbox utility).
   * Creates a PUBLIC_REPLY from CUSTOMER and resumes SLA if waiting.
   */
  static async simulateCustomerReply(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { customerName, content } = req.body;

      if (!content || !content.trim()) {
        res.status(400).json({ error: 'Customer reply content is required.' });
        return;
      }

      const message = await MessageService.createMessage({
        ticketId: id,
        senderName: customerName || 'Customer',
        senderType: SenderType.CUSTOMER,
        type: MessageType.PUBLIC_REPLY,
        content: content.trim(),
      });

      res.status(201).json({
        message,
        notification: 'Customer reply recorded. Ticket SLA has resumed.',
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to simulate customer reply.' });
    }
  }
}
