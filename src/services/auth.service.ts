import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../data/store';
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
  isRequestor: boolean;
  isBidder: boolean;
  bidderProfile?: {
    category: string;
    aadhaarNumber?: string;
    drivingLicenseNumber?: string;
    photoUrl?: string;
    aadhaarCardUrl?: string;
    selfieUrl?: string;
    address?: { street: string; city: string; state: string; pincode: string };
    experienceYears?: number;
    experienceDetails?: string;
    bio?: string;
    workPhotosUrl?: string[];
    workVideoUrl?: string;
    clientReference?: { name: string; phone: string; note: string };
  };
}

/**
 * Register a new user. Bidders get a trust card computed on registration.
 */
export function registerUser(input: RegisterInput) {
  // Check if username already exists
  const existing = db.users.find((u) => u.username === input.username);
  if (existing) {
    throw { statusCode: 409, message: 'Username already exists' };
  }

  const hashedPassword = bcrypt.hashSync(input.password, 10);
  const userId = `user-${uuidv4().slice(0, 8)}`;

  let bidderProfile: BidderProfile | undefined;

  if (input.isBidder && input.bidderProfile) {
    const bp = input.bidderProfile;
    const trustCard = buildTrustCardFromInput(
      `${input.firstName} ${input.lastName}`,
      bp.category,
      {
        mobileVerified: true,
        emailVerified: !!input.email,
        aadhaarVerified: false,
        selfieVerified: false,
        hasPhoto: !!bp.photoUrl,
        hasAddress: !!bp.address,
        hasExperience: !!bp.experienceYears,
        hasCategory: true,
        hasBio: !!bp.bio,
        hasWorkPhotos: !!(bp.workPhotosUrl && bp.workPhotosUrl.length > 0),
        hasWorkVideos: !!bp.workVideoUrl,
        hasClientReferences: !!bp.clientReference,
        jobsCompletedCount: 0,
        jobCompletionRate: 100,
        onTimeArrivalRate: 100,
        cancellationRate: 0,
        averageRating: 0,
        reviewCount: 0,
      }
    );

    bidderProfile = {
      ...bp,
      trustCard,
    };
  }

  const newUser: UserRecord = {
    id: userId,
    username: input.username,
    password: hashedPassword,
    firstName: input.firstName,
    lastName: input.lastName,
    phoneNumber: input.phoneNumber,
    email: input.email,
    status: 'pending',
    roles: {
      isRequestor: input.isRequestor,
      isBidder: input.isBidder,
      isAdmin: false,
    },
    bidderProfile,
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);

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
 * Login with username and password.
 */
export function loginUser(username: string, password: string) {
  const user = db.users.find((u) => u.username === username);
  if (!user) {
    throw { statusCode: 401, message: 'Invalid username or password' };
  }

  const isValid = bcrypt.compareSync(password, user.password);
  if (!isValid) {
    throw { statusCode: 401, message: 'Invalid username or password' };
  }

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
 * Refresh access token using a valid refresh token.
 */
export function refreshAccessToken(refreshToken: string) {
  const decoded = verifyRefreshToken(refreshToken);

  // Verify user still exists
  const user = db.users.find((u) => u.id === decoded.userId);
  if (!user) {
    throw { statusCode: 401, message: 'User no longer exists' };
  }

  const tokenPayload: JwtPayload = {
    userId: user.id,
    username: user.username,
    isRequestor: user.roles.isRequestor,
    isBidder: user.roles.isBidder,
    isAdmin: user.roles.isAdmin,
  };

  const accessToken = signAccessToken(tokenPayload);

  return { accessToken };
}

/**
 * Get user profile by ID (strips password).
 */
export function getUserProfile(userId: string) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    throw { statusCode: 404, message: 'User not found' };
  }

  const { password, ...userWithoutPassword } = user;
  return userWithoutPassword;
}
