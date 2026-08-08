import { db } from '../data/store';
import { UserStatus } from '../types/user.types';

/**
 * List all users with optional filters.
 */
export function listUsers(filters?: { status?: string; role?: string }) {
  let users = db.users;

  if (filters?.status) {
    users = users.filter((u) => u.status === filters.status);
  }

  if (filters?.role === 'bidder') {
    users = users.filter((u) => u.roles.isBidder);
  } else if (filters?.role === 'requestor') {
    users = users.filter((u) => u.roles.isRequestor);
  } else if (filters?.role === 'admin') {
    users = users.filter((u) => u.roles.isAdmin);
  }

  // Strip passwords
  return users.map(({ password, ...rest }) => rest);
}

/**
 * Get a single user by ID.
 */
export function getUserById(userId: string) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const { password, ...rest } = user;
  return rest;
}

/**
 * Update user status (admin approve/reject with note).
 * Also updates verification badges on the bidder's trust card if applicable.
 */
export function updateUserStatus(userId: string, newStatus: UserStatus, adminNote: string) {
  const userIndex = db.users.findIndex((u) => u.id === userId);
  if (userIndex === -1) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const user = db.users[userIndex];

  // Update status and admin note
  user.status = newStatus;
  user.adminNote = adminNote;

  // If user is a bidder, update verification badges on trust card
  if (user.bidderProfile?.trustCard) {
    const isApproved = newStatus === 'approved';
    user.bidderProfile.trustCard.verificationBadges = {
      ...user.bidderProfile.trustCard.verificationBadges,
      aadhaarVerified: isApproved,
      selfieVerified: isApproved,
      mobileVerified: true,
      emailVerified: true,
      workRecordsVerified: isApproved,
    };
  }

  db.users[userIndex] = user;

  const { password, ...rest } = user;
  return rest;
}
