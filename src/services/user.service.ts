import { query } from '../config/db';
import { USER_SELECT_SQL, mapUserWithBidderRow } from '../data/store';
import { UserStatus } from '../types/user.types';

/**
 * List all users with optional filters from PostgreSQL (joining users and bidder_users).
 */
export async function listUsers(filters?: { status?: string; role?: string }) {
  let sql = USER_SELECT_SQL + ' WHERE 1=1';
  const params: any[] = [];

  if (filters?.status) {
    params.push(filters.status);
    sql += ` AND u.status = $${params.length}`;
  }

  if (filters?.role === 'bidder') {
    sql += ' AND u.is_bidder = TRUE';
  } else if (filters?.role === 'requestor') {
    sql += ' AND u.is_requestor = TRUE';
  } else if (filters?.role === 'admin') {
    sql += ' AND u.is_admin = TRUE';
  }

  sql += ' ORDER BY u.created_at DESC';

  const res = await query(sql, params);
  return res.rows.map((row) => {
    const user = mapUserWithBidderRow(row);
    const { password, ...rest } = user;
    return rest;
  });
}

/**
 * Get a single user by ID from PostgreSQL (joining users and bidder_users).
 */
export async function getUserById(userId: string) {
  const res = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  if (res.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const user = mapUserWithBidderRow(res.rows[0]);
  const { password, ...rest } = user;
  return rest;
}

/**
 * Update user status in PostgreSQL users and bidder_users tables (admin approve/reject with note).
 */
export async function updateUserStatus(userId: string, newStatus: UserStatus, adminNote: string) {
  const res = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  if (res.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const user = mapUserWithBidderRow(res.rows[0]);
  user.status = newStatus;
  user.adminNote = adminNote;

  // 1. Update users table
  await query('UPDATE users SET status = $1, admin_note = $2 WHERE id = $3', [newStatus, adminNote, userId]);

  // 2. If user is a bidder, update trust card in bidder_users table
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

    await query('UPDATE bidder_users SET trust_card = $1 WHERE user_id = $2', [
      JSON.stringify(user.bidderProfile.trustCard),
      userId,
    ]);
  }

  // Fetch updated user with joined profile
  const updatedRes = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  const updatedUser = mapUserWithBidderRow(updatedRes.rows[0]);
  const { password, ...rest } = updatedUser;
  return rest;
}

/**
 * Update profile details, photos, and videos for a user in PostgreSQL.
 */
export async function updateUserProfile(userId: string, input: any) {
  const res = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  if (res.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const currentUser = mapUserWithBidderRow(res.rows[0]);

  // 1. Update basic user info if provided
  const firstName = input.firstName || currentUser.firstName;
  const lastName = input.lastName || currentUser.lastName;
  const phoneNumber = input.phoneNumber || currentUser.phoneNumber;
  const email = input.email !== undefined ? input.email : currentUser.email;

  await query(
    'UPDATE users SET first_name = $1, last_name = $2, phone_number = $3, email = $4 WHERE id = $5',
    [firstName, lastName, phoneNumber, email || null, userId]
  );

  // 2. If user is a bidder, update bidder profile including photos, videos, and documents
  if (currentUser.isBidder || input.bidderProfile || input.isBidder) {
    const bp = input.bidderProfile || {};
    const category = bp.category || input.category || currentUser.bidderProfile?.category || 'General';
    const photoUrl = bp.photoUrl || input.photoUrl || currentUser.bidderProfile?.photoUrl || null;
    const aadhaarCardUrl = bp.aadhaarCardUrl || input.aadhaarCardUrl || currentUser.bidderProfile?.aadhaarCardUrl || null;
    const selfieUrl = bp.selfieUrl || input.selfieUrl || currentUser.bidderProfile?.selfieUrl || null;
    const drivingLicenseUrl = bp.drivingLicenseUrl || input.drivingLicenseUrl || currentUser.bidderProfile?.drivingLicenseUrl || null;
    const bio = bp.bio || input.bio || currentUser.bidderProfile?.bio || null;
    const experienceYears = bp.experienceYears !== undefined ? bp.experienceYears : (input.experienceYears !== undefined ? input.experienceYears : currentUser.bidderProfile?.experienceYears || null);
    const experienceDetails = bp.experienceDetails || input.experienceDetails || currentUser.bidderProfile?.experienceDetails || null;
    const workPhotosUrl = bp.workPhotosUrl || input.workPhotosUrl || currentUser.bidderProfile?.workPhotosUrl || [];
    const workVideoUrl = bp.workVideoUrl || input.workVideoUrl || currentUser.bidderProfile?.workVideoUrl || null;

    // Check if row in bidder_users exists
    const bidderRes = await query('SELECT user_id FROM bidder_users WHERE user_id = $1', [userId]);
    if (bidderRes.rows.length === 0) {
      await query(
        `INSERT INTO bidder_users (user_id, category, photo_url, aadhaar_card_url, selfie_url, driving_license_url, bio, experience_years, experience_details, work_photos_url, work_video_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [userId, category, photoUrl, aadhaarCardUrl, selfieUrl, drivingLicenseUrl, bio, experienceYears, experienceDetails, workPhotosUrl, workVideoUrl]
      );
    } else {
      await query(
        `UPDATE bidder_users
         SET category = $1, photo_url = $2, aadhaar_card_url = $3, selfie_url = $4, driving_license_url = $5, bio = $6, experience_years = $7, experience_details = $8, work_photos_url = $9, work_video_url = $10
         WHERE user_id = $11`,
        [category, photoUrl, aadhaarCardUrl, selfieUrl, drivingLicenseUrl, bio, experienceYears, experienceDetails, workPhotosUrl, workVideoUrl, userId]
      );
    }
  }

  // Return updated user record
  const updatedRes = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  const updatedUser = mapUserWithBidderRow(updatedRes.rows[0]);
  const { password, ...rest } = updatedUser;
  return rest;
}

