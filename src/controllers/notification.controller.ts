import { Request, Response } from 'express';
import { getUserNotifications, markNotificationRead } from '../services/notification.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

/**
 * GET /api/notifications
 */
export async function getNotifications(req: Request, res: Response): Promise<void> {
  try {
    const notifications = await getUserNotifications(req.user!.userId);
    sendSuccess(res, notifications);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * PATCH /api/notifications/:id/read
 */
export async function markRead(req: Request, res: Response): Promise<void> {
  try {
    const notification = await markNotificationRead(req.params.id, req.user!.userId);
    sendSuccess(res, notification, 'Notification marked as read');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}
