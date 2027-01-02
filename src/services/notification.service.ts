import { supabase, raiseIfError } from '../config/db';
import { mapNotificationRow } from '../data/store';
import { AppNotification } from '../types/marketplace.types';

/**
 * Get all notifications for a specific user from Supabase.
 */
export async function getUserNotifications(userId: string): Promise<AppNotification[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .or(`user_id.eq.${userId},user_id.eq.all`)
    .order('created_at', { ascending: false });
  raiseIfError(error);
  return (data || []).map(mapNotificationRow);
}

/**
 * Mark a notification as read in Supabase.
 */
export async function markNotificationRead(notificationId: string, userId: string): Promise<AppNotification> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('id', notificationId)
    .limit(1);
  raiseIfError(error);

  if (!data || data.length === 0) {
    throw { statusCode: 404, message: 'Notification not found' };
  }

  const notification = mapNotificationRow(data[0]);

  if (notification.userId !== userId && notification.userId !== 'all') {
    throw { statusCode: 403, message: 'You can only manage your own notifications' };
  }

  const { data: updateData, error: updateErr } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', notificationId)
    .select('*');
  raiseIfError(updateErr, 'Failed to mark notification as read');

  if (!updateData || updateData.length === 0) {
    throw { statusCode: 404, message: 'Notification not found' };
  }

  return mapNotificationRow(updateData[0]);
}
