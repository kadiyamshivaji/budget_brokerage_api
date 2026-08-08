import { UserRecord } from '../types/user.types';
import { JobRequest, Bid, AppNotification } from '../types/marketplace.types';
import { seedUsers, seedRequests, seedBids } from './seed';

/**
 * In-Memory Data Store
 * All services read/write from this object.
 * Data resets on server restart.
 */
export const db = {
  users: [...seedUsers] as UserRecord[],
  requests: [...seedRequests] as JobRequest[],
  bids: [...seedBids] as Bid[],
  notifications: [] as AppNotification[],
};

/**
 * Reset all data back to seed values (useful for testing).
 */
export function resetStore(): void {
  db.users = [...seedUsers];
  db.requests = [...seedRequests];
  db.bids = [...seedBids];
  db.notifications = [];
}
