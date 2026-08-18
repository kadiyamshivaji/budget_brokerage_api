import { query } from '../config/db';
import { mapNotificationRow } from '../data/store';
import { AppNotification } from '../types/marketplace.types';

/**
 * Get all notifications for a specific user from PostgreSQL.
 */
export async function getUserNotifications(userId: string): Promise<AppNotification[]> {
  const res = await query('SELECT * FROM notifications WHERE user_id = $1 OR user_id = $2 ORDER BY created_at DESC', [userId, 'all']);
  return res.rows.map(mapNotificationRow);
}

/**
 * Mark a notification as read in PostgreSQL.
 */
export async function markNotificationRead(notificationId: string, userId: string): Promise<AppNotification> {
  const res = await query('SELECT * FROM notifications WHERE id = $1', [notificationId]);
  if (res.rows.length === 0) {
    throw { statusCode: 404, message: 'Notification not found' };
  }

  const notification = mapNotificationRow(res.rows[0]);

  if (notification.userId !== userId && notification.userId !== 'all') {
    throw { statusCode: 403, message: 'You can only manage your own notifications' };
  }

  const updateRes = await query('UPDATE notifications SET read = TRUE WHERE id = $1 RETURNING *', [notificationId]);
  return mapNotificationRow(updateRes.rows[0]);
}
