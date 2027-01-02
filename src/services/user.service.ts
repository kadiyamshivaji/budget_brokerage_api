import { supabase, raiseIfError } from '../config/db';
import { USER_SELECT, mapUserWithBidderRow, attachBidderProfiles, saveBidderProfile } from '../data/store';
import { UserStatus } from '../types/user.types';

/** Fetch all users joined with their bidder profile (raw rows). */
async function fetchAllUserRows() {
  const { data, error } = await supabase
    .from('users')
    .select(USER_SELECT)
    .order('created_at', { ascending: false });
  raiseIfError(error);
  return attachBidderProfiles(data || []);
}

/** Fetch a single joined user row by id. */
async function fetchUserRow(userId: string) {
  const { data, error } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('id', userId)
    .limit(1);
  raiseIfError(error);
  if (!data || data.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }
  const [row] = await attachBidderProfiles(data);
  return row;
}

/**
 * List all users with optional filters from Supabase (joining users and bidder_users).
 */
export async function listUsers(filters?: { status?: string; role?: string }) {
  const rows = await fetchAllUserRows();

  let users = rows.map((row) => {
    const user = mapUserWithBidderRow(row);
    const { password, ...rest } = user;
    return rest;
  });

  if (filters?.status) {
    users = users.filter((u) => u.status === filters.status);
  }

  if (filters?.role === 'bidder') {
    users = users.filter((u) => Boolean(u.isBidder));
  } else if (filters?.role === 'requestor') {
    users = users.filter((u) => Boolean(u.isRequestor));
  } else if (filters?.role === 'admin') {
    users = users.filter((u) => Boolean(u.isAdmin));
  }

  return users;
}

/**
 * Get a single user by ID from Supabase (joining users and bidder_users).
 */
export async function getUserById(userId: string) {
  const row = await fetchUserRow(userId);
  const user = mapUserWithBidderRow(row);
  const { password, ...rest } = user;
  return rest;
}

/**
 * Update user status in Supabase users and bidder_users tables (admin approve/reject with note).
 */
export async function updateUserStatus(userId: string, newStatus: UserStatus, adminNote: string) {
  const row = await fetchUserRow(userId);
  const user = mapUserWithBidderRow(row);
  user.status = newStatus;
  user.adminNote = adminNote;

  // 1. Update users table
  const { error: userUpdateErr } = await supabase
    .from('users')
    .update({ status: newStatus, admin_note: adminNote })
    .eq('id', userId);
  raiseIfError(userUpdateErr, 'Failed to update user status');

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

    await saveBidderProfile(
      userId,
      { trust_card: user.bidderProfile.trustCard },
      { ...user.bidderProfile, trustCard: user.bidderProfile.trustCard },
      'update'
    );
  }

  // Fetch updated user with joined profile
  const updatedRow = await fetchUserRow(userId);
  const updatedUser = mapUserWithBidderRow(updatedRow);
  const { password, ...rest } = updatedUser;
  return rest;
}

/**
 * Update profile details, photos, and videos for a user in Supabase.
 */
export async function updateUserProfile(userId: string, input: any) {
  const row = await fetchUserRow(userId);
  const currentUser = mapUserWithBidderRow(row);

  // 1. Update basic user info if provided
  const firstName = input.firstName || currentUser.firstName;
  const lastName = input.lastName || currentUser.lastName;
  const phoneNumber = input.phoneNumber || currentUser.phoneNumber;
  const email = input.email !== undefined ? input.email : currentUser.email;

  const { error: basicErr } = await supabase
    .from('users')
    .update({
      first_name: firstName,
      last_name: lastName,
      phone_number: phoneNumber,
      email: email || null,
    })
    .eq('id', userId);
  raiseIfError(basicErr, 'Failed to update user profile');

  // 2. If user is a bidder, update bidder profile including photos, videos, and documents
  if (currentUser.isBidder || input.bidderProfile || input.isBidder) {
    const bp = input.bidderProfile || {};
    const category = bp.category || input.category || currentUser.bidderProfile?.category || 'General';
    const photoUrl = bp.photoUrl || input.photoUrl || currentUser.bidderProfile?.photoUrl || null;
    const aadhaarCardUrl = bp.aadhaarCardUrl || input.aadhaarCardUrl || currentUser.bidderProfile?.aadhaarCardUrl || null;
    const selfieUrl = bp.selfieUrl || input.selfieUrl || currentUser.bidderProfile?.selfieUrl || null;
    const drivingLicenseUrl = bp.drivingLicenseUrl || input.drivingLicenseUrl || currentUser.bidderProfile?.drivingLicenseUrl || null;
    const bio = bp.bio || input.bio || currentUser.bidderProfile?.bio || null;
    const experienceYears =
      bp.experienceYears !== undefined
        ? bp.experienceYears
        : input.experienceYears !== undefined
          ? input.experienceYears
          : currentUser.bidderProfile?.experienceYears || null;
    const experienceDetails = bp.experienceDetails || input.experienceDetails || currentUser.bidderProfile?.experienceDetails || null;
    const workPhotosUrl = bp.workPhotosUrl || input.workPhotosUrl || currentUser.bidderProfile?.workPhotosUrl || [];
    const workVideoUrl = bp.workVideoUrl || input.workVideoUrl || currentUser.bidderProfile?.workVideoUrl || null;

    const updates = {
      category,
      photo_url: photoUrl,
      aadhaar_card_url: aadhaarCardUrl,
      selfie_url: selfieUrl,
      driving_license_url: drivingLicenseUrl,
      bio,
      experience_years: experienceYears,
      experience_details: experienceDetails,
      work_photos_url: workPhotosUrl,
      work_video_url: workVideoUrl,
    };

    // Check if row in bidder_users exists
    const { data: bidderRow, error: bidderCheckErr } = await supabase
      .from('bidder_users')
      .select('user_id')
      .eq('user_id', userId)
      .limit(1);

    // If bidder_users is unavailable, fall back to users.bidder_profile
    if (bidderCheckErr && ['42501', '42P01', 'PGRST205', 'PGRST200'].includes(bidderCheckErr.code || '')) {
      await saveBidderProfile(userId, updates, {
        ...(currentUser.bidderProfile || {}),
        category,
        photoUrl: photoUrl || undefined,
        aadhaarCardUrl: aadhaarCardUrl || undefined,
        selfieUrl: selfieUrl || undefined,
        drivingLicenseUrl: drivingLicenseUrl || undefined,
        bio: bio || undefined,
        experienceYears: experienceYears ?? undefined,
        experienceDetails: experienceDetails || undefined,
        workPhotosUrl,
        workVideoUrl: workVideoUrl || undefined,
      });
    } else {
      raiseIfError(bidderCheckErr);

      if (!bidderRow || bidderRow.length === 0) {
        const { error: insertErr } = await supabase.from('bidder_users').insert({
          user_id: userId,
          ...updates,
        });
        raiseIfError(insertErr, 'Failed to create bidder profile');
      } else {
        const { error: updateErr } = await supabase
          .from('bidder_users')
          .update(updates)
          .eq('user_id', userId);
        raiseIfError(updateErr, 'Failed to update bidder profile');
      }
  }

  // Return updated user record
  const updatedRow = await fetchUserRow(userId);
  const updatedUser = mapUserWithBidderRow(updatedRow);
  const { password, ...rest } = updatedUser;
  return rest;
}}
