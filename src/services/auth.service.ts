import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { supabase, raiseIfError } from '../config/db';
import { USER_SELECT, mapUserWithBidderRow, attachBidderProfiles, saveBidderProfile } from '../data/store';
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
 * Register a new user in Supabase (users table and bidder_users table).
 */
export async function registerUser(input: RegisterInput) {
  // Check if username already exists
  const { data: existing, error: existingErr } = await supabase
    .from('users')
    .select('id')
    .eq('username', input.username)
    .eq('phone_number', input.phoneNumber)
    .limit(1);
  raiseIfError(existingErr);

  if (existing && existing.length > 0) {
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
  const { error: userInsertErr } = await supabase.from('users').insert({
    id: userId,
    username: input.username,
    password: hashedPassword,
    first_name: input.firstName,
    last_name: input.lastName,
    phone_number: input.phoneNumber,
    email: input.email || null,
    status: 'pending',
    is_requestor: isRequestor,
    is_bidder: isBidder,
    is_admin: false,
    created_at: createdAt,
  });
  raiseIfError(userInsertErr, 'Failed to create user');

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
    const drivingLicenseUrl = bp.drivingLicenseUrl || (input as any).drivingLicenseUrl || null;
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

    await saveBidderProfile(
      userId,
      {
        category,
        aadhaar_number: aadhaarNumber,
        driving_license_number: drivingLicenseNumber,
        photo_url: photoUrl,
        aadhaar_card_url: aadhaarCardUrl,
        selfie_url: selfieUrl,
        driving_license_url: drivingLicenseUrl,
        address_street: addressStreet,
        address_city: addressCity,
        address_state: addressState,
        address_pincode: addressPincode,
        experience_years: experienceYears,
        experience_details: experienceDetails,
        bio,
        work_photos_url: workPhotosUrl,
        work_video_url: workVideoUrl,
        trust_card: trustCard,
      },
      {
        category,
        aadhaarNumber: aadhaarNumber || undefined,
        drivingLicenseNumber: drivingLicenseNumber || undefined,
        photoUrl: photoUrl || undefined,
        aadhaarCardUrl: aadhaarCardUrl || undefined,
        selfieUrl: selfieUrl || undefined,
        drivingLicenseUrl: drivingLicenseUrl || undefined,
        address: { street: addressStreet || '', city: addressCity || '', state: addressState || '', pincode: addressPincode || '' },
        experienceYears: experienceYears ?? undefined,
        experienceDetails: experienceDetails || undefined,
        bio: bio || undefined,
        workPhotosUrl,
        workVideoUrl: workVideoUrl || undefined,
        trustCard,
      },
      'insert'
    );
  }

  // Fetch created user with joined bidder_users profile
  const newUser = await fetchUserRowOrFail(userId);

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

/** Fetch one user with its bidder_users profile, mapped to UserRecord. */
async function fetchUserRowOrFail(userId: string) {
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
  return mapUserWithBidderRow(row);
}

/**
 * Login with username and password against Supabase users & bidder_users.
 */
export async function loginUser(username: string, password: string) {
  const { data, error } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('username', username)
    .limit(1);
  raiseIfError(error);

  if (!data || data.length === 0) {
    throw { statusCode: 401, message: 'Invalid username or password' };
  }

  const userRow = data[0];
  const isValid = bcrypt.compareSync(password, userRow.password);
  if (!isValid) {
    throw { statusCode: 401, message: 'Invalid username or password' };
  }

  const [enrichedRow] = await attachBidderProfiles(data);
  const user = mapUserWithBidderRow(enrichedRow);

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
 * Refresh access token using a valid refresh token against Supabase.
 */
export async function refreshAccessToken(refreshToken: string) {
  const decoded = verifyRefreshToken(refreshToken);

  const { data, error } = await supabase
    .from('users')
    .select('id, username, is_requestor, is_bidder, is_admin')
    .eq('id', decoded.userId)
    .limit(1);
  raiseIfError(error);

  if (!data || data.length === 0) {
    throw { statusCode: 401, message: 'User no longer exists' };
  }

  const userRow = data[0];
  const tokenPayload: JwtPayload = {
    userId: userRow.id,
    username: userRow.username,
    isRequestor: mapBool(userRow.is_requestor),
    isBidder: mapBool(userRow.is_bidder),
    isAdmin: mapBool(userRow.is_admin),
  };

  const accessToken = signAccessToken(tokenPayload);

  return { accessToken };
}

/**
 * Get user profile by ID from Supabase (strips password).
 */
export async function getUserProfile(userId: string) {
  const user = await fetchUserRowOrFail(userId);
  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}

function mapBool(value: any): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    return v === 't' || v === 'true' || v === '1' || v === 'yes';
  }
  return Boolean(value);
}
