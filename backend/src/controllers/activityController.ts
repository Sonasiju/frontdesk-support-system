import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { AuditService } from '../services/auditService';

export class ActivityController {
  static async getActivities(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const activities = await AuditService.getActivities(id);
      res.json({ activities });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to fetch ticket activities.' });
    }
  }
}
