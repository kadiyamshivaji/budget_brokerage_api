import { z } from 'zod';

const booleanCoerce = z.preprocess((val) => {
  if (typeof val === 'string') {
    return val.toLowerCase() === 'true' || val === '1';
  }
  return Boolean(val);
}, z.boolean());

// ─── Bidder Profile Schema (nested in registration) ───
const bidderProfileSchema = z.object({
  category: z.string().optional(),
  aadhaarNumber: z.string().optional(),
  drivingLicenseNumber: z.string().optional(),
  photoUrl: z.string().optional(),
  aadhaarCardUrl: z.string().optional(),
  selfieUrl: z.string().optional(),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    pincode: z.string().optional(),
  }).optional(),
  experienceYears: z.number().int().min(0).optional(),
  experienceDetails: z.string().optional(),
  bio: z.string().optional(),
  workPhotosUrl: z.array(z.string()).optional(),
  workVideoUrl: z.string().optional(),
  clientReference: z.object({
    name: z.string().optional(),
    phone: z.string().optional(),
    note: z.string().optional(),
  }).optional(),
});

// ─── Register Schema ───
export const registerSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters').max(50),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phoneNumber: z.string().regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number'),
  email: z.string().email('Invalid email format').optional().or(z.literal('')),
  isRequestor: booleanCoerce.default(false),
  isBidder: booleanCoerce.default(false),
  roles: z.object({
    isRequestor: booleanCoerce.optional(),
    isBidder: booleanCoerce.optional(),
    isAdmin: booleanCoerce.optional(),
  }).optional(),
  category: z.string().optional(),
  bidderProfile: bidderProfileSchema.optional(),
});

// ─── Login Schema ───
export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

// ─── Refresh Token Schema ───
export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});
