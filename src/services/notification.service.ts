import { db } from '../data/store';
import { AppNotification } from '../types/marketplace.types';

/**
 * Get all notifications for a specific user.
 */
export function getUserNotifications(userId: string): AppNotification[] {
  return db.notifications.filter((n) => n.userId === userId || n.userId === 'all');
}

/**
 * Mark a notification as read.
 */
export function markNotificationRead(notificationId: string, userId: string): AppNotification {
  const notification = db.notifications.find((n) => n.id === notificationId);
  if (!notification) {
    throw { statusCode: 404, message: 'Notification not found' };
  }

  if (notification.userId !== userId && notification.userId !== 'all') {
    throw { statusCode: 403, message: 'You can only manage your own notifications' };
  }

  notification.read = true;
  return notification;
}
