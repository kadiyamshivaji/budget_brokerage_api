import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db';
import { USER_SELECT_SQL, mapUserWithBidderRow } from '../data/store';
import { UserRecord, BidderProfile } from '../types/user.types';
import { signAccessToken, signRefreshToken, verifyRefreshToken, JwtPayload } from '../utils/jwt';
import { buildTrustCardFromInput } from './trustScore.service';

interface RegisterInput {
  username: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
  isRequestor?: boolean;
  isBidder?: boolean;
  roles?: {
    isRequestor?: boolean;
    isBidder?: boolean;
    isAdmin?: boolean;
  };
  category?: string;
  bidderProfile?: {
    category?: string;
    aadhaarNumber?: string;
    drivingLicenseNumber?: string;
    photoUrl?: string;
    aadhaarCardUrl?: string;
    selfieUrl?: string;
    drivingLicenseUrl?: string;
    address?: { street?: string; city?: string; state?: string; pincode?: string };
    experienceYears?: number;
    experienceDetails?: string;
    bio?: string;
    workPhotosUrl?: string[];
    workVideoUrl?: string;
    clientReference?: { name?: string; phone?: string; note?: string };
  };
}

/**
 * Register a new user in PostgreSQL (users table and bidder_users table).
 */
export async function registerUser(input: RegisterInput) {
  // Check if username already exists
  const existingRes = await query('SELECT id FROM users WHERE username = $1 and phone_number=$2', [input.username, input.phoneNumber]);
  if (existingRes.rows.length > 0) {
    throw { statusCode: 409, message: 'Username already exists' };
  }

  const hashedPassword = bcrypt.hashSync(input.password, 10);
  const userId = `user-${uuidv4().slice(0, 8)}`;
  const createdAt = new Date().toISOString();

  // Determine if user is a bidder or requestor (supports input.roles, top-level flags, or bidderProfile/category)
  const isBidder = Boolean(
    input.roles?.isBidder || input.isBidder
    // || input.bidderProfile || input.category
  );
  const isRequestor = Boolean(
    input.roles?.isRequestor !== undefined
      ? input.roles.isRequestor
      : input.isRequestor !== undefined
        ? input.isRequestor
        : !isBidder
  );

  // 1. Insert into users table
  await query(
    `INSERT INTO users (id, username, password, first_name, last_name, phone_number, email, status, is_requestor, is_bidder, is_admin, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      userId,
      input.username,
      hashedPassword,
      input.firstName,
      input.lastName,
      input.phoneNumber,
      input.email || null,
      'pending',
      isRequestor,
      isBidder,
      false,
      createdAt,
    ]
  );

  // 2. If user is a bidder, insert profile into bidder_users table
  if (isBidder) {
    const bp = input.bidderProfile || {};
    const category = bp.category || input.category || 'General';

    const photoUrl = bp.photoUrl || (input as any).photoUrl || null;
    const address = bp.address || (input as any).address || {};
    const addressStreet = address.street || (input as any).addressStreet || null;
    const addressCity = address.city || (input as any).addressCity || null;
    const addressState = address.state || (input as any).addressState || null;
    const addressPincode = address.pincode || (input as any).addressPincode || null;

    const experienceYears = bp.experienceYears !== undefined ? bp.experienceYears : ((input as any).experienceYears || null);
    const experienceDetails = bp.experienceDetails || (input as any).experienceDetails || null;
    const bio = bp.bio || (input as any).bio || null;
    const aadhaarNumber = bp.aadhaarNumber || (input as any).aadhaarNumber || null;
    const drivingLicenseNumber = bp.drivingLicenseNumber || (input as any).drivingLicenseNumber || null;
    const aadhaarCardUrl = bp.aadhaarCardUrl || (input as any).aadhaarCardUrl || null;
    const selfieUrl = bp.selfieUrl || (input as any).selfieUrl || null;
    const drivingLicenseUrl = bp.drivingLicenseUrl || (input as any).drivingLicenseUrl || (bp as any).drivingLicenseUrl || null;
    const workPhotosUrl = bp.workPhotosUrl || (input as any).workPhotosUrl || [];
    const workVideoUrl = bp.workVideoUrl || (input as any).workVideoUrl || null;
    const clientReference = bp.clientReference || (input as any).clientReference || null;

    const trustCard = buildTrustCardFromInput(
      `${input.firstName} ${input.lastName}`,
      category,
      {
        mobileVerified: true,
        emailVerified: !!input.email,
        aadhaarVerified: false,
        selfieVerified: false,
        hasPhoto: !!photoUrl,
        hasAddress: !!(addressStreet || addressCity || addressPincode),
        hasExperience: !!experienceYears,
        hasCategory: true,
        hasBio: !!bio,
        hasWorkPhotos: !!(workPhotosUrl && workPhotosUrl.length > 0),
        hasWorkVideos: !!workVideoUrl,
        hasClientReferences: !!clientReference,
        jobsCompletedCount: 0,
        jobCompletionRate: 100,
        onTimeArrivalRate: 100,
        cancellationRate: 0,
        averageRating: 0,
        reviewCount: 0,
      }
    );

    try {
      await query(
        `INSERT INTO bidder_users (
          user_id, category, aadhaar_number, driving_license_number, photo_url, aadhaar_card_url, selfie_url, driving_license_url,
          address_street, address_city, address_state, address_pincode,
          experience_years, experience_details, bio, work_photos_url, work_video_url, trust_card
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
        [
          userId,
          category,
          aadhaarNumber,
          drivingLicenseNumber,
          photoUrl,
          aadhaarCardUrl,
          selfieUrl,
          drivingLicenseUrl,
          addressStreet,
          addressCity,
          addressState,
          addressPincode,
          experienceYears,
          experienceDetails,
          bio,
          workPhotosUrl,
          workVideoUrl,
          JSON.stringify(trustCard),
        ]
      );
    } catch (err: any) {
      console.error('Error inserting into bidder_users table:', err);
      throw { statusCode: 500, message: `Failed to save bidder profile: ${err.message}` };
    }
  }

  // Fetch created user with joined bidder_users profile
  const userRes = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  const newUser = mapUserWithBidderRow(userRes.rows[0]);

  // Generate tokens
  const tokenPayload: JwtPayload = {
    userId: newUser.id,
    username: newUser.username,
    isRequestor: newUser.roles.isRequestor,
    isBidder: newUser.roles.isBidder,
    isAdmin: newUser.roles.isAdmin,
  };

  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken(tokenPayload);

  // Return user without password
  const { password, ...userWithoutPassword } = newUser;

  return {
    user: userWithoutPassword,
    accessToken,
    refreshToken,
  };
}

/**
 * Login with username and password against PostgreSQL users & bidder_users.
 */
export async function loginUser(username: string, password: string) {
  const res = await query(`${USER_SELECT_SQL} WHERE u.username = $1`, [username]);
  if (res.rows.length === 0) {
    throw { statusCode: 401, message: 'Invalid username or password' };
  }

  const userRow = res.rows[0];
  const isValid = bcrypt.compareSync(password, userRow.password);
  if (!isValid) {
    throw { statusCode: 401, message: 'Invalid username or password' };
  }

  const user = mapUserWithBidderRow(userRow);

  const tokenPayload: JwtPayload = {
    userId: user.id,
    username: user.username,
    isRequestor: user.roles.isRequestor,
    isBidder: user.roles.isBidder,
    isAdmin: user.roles.isAdmin,
  };

  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken(tokenPayload);

  const { password: _, ...userWithoutPassword } = user;

  return {
    user: userWithoutPassword,
    accessToken,
    refreshToken,
  };
}

/**
 * Refresh access token using a valid refresh token against PostgreSQL.
 */
export async function refreshAccessToken(refreshToken: string) {
  const decoded = verifyRefreshToken(refreshToken);

  const res = await query('SELECT id, username, is_requestor, is_bidder, is_admin FROM users WHERE id = $1', [decoded.userId]);
  if (res.rows.length === 0) {
    throw { statusCode: 401, message: 'User no longer exists' };
  }

  const userRow = res.rows[0];
  const tokenPayload: JwtPayload = {
    userId: userRow.id,
    username: userRow.username,
    isRequestor: userRow.is_requestor,
    isBidder: userRow.is_bidder,
    isAdmin: userRow.is_admin,
  };

  const accessToken = signAccessToken(tokenPayload);

  return { accessToken };
}

/**
 * Get user profile by ID from PostgreSQL (strips password).
 */
export async function getUserProfile(userId: string) {
  const res = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [userId]);
  if (res.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const user = mapUserWithBidderRow(res.rows[0]);
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}
