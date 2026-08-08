import { z } from 'zod';

// ─── Bidder Profile Schema (nested in registration) ───
const bidderProfileSchema = z.object({
  category: z.string().min(1, 'Category is required'),
  aadhaarNumber: z.string().optional(),
  drivingLicenseNumber: z.string().optional(),
  photoUrl: z.string().optional(),
  aadhaarCardUrl: z.string().optional(),
  selfieUrl: z.string().optional(),
  address: z.object({
    street: z.string().min(1),
    city: z.string().min(1),
    state: z.string().min(1),
    pincode: z.string().regex(/^\d{6}$/, 'Must be a 6-digit Indian pincode'),
  }).optional(),
  experienceYears: z.number().int().min(0).optional(),
  experienceDetails: z.string().optional(),
  bio: z.string().optional(),
  workPhotosUrl: z.array(z.string()).optional(),
  workVideoUrl: z.string().optional(),
  clientReference: z.object({
    name: z.string().min(1),
    phone: z.string().min(1),
    note: z.string().min(1),
  }).optional(),
});

// ─── Register Schema ───
export const registerSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters').max(50),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phoneNumber: z.string().regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number'),
  email: z.string().email('Invalid email format').optional(),
  isRequestor: z.boolean().default(false),
  isBidder: z.boolean().default(false),
  bidderProfile: bidderProfileSchema.optional(),
})
  // .refine(
  //   (data) => data.isRequestor || data.isBidder,
  //   { message: 'User must be either a Requestor or a Bidder (or both)', path: ['isRequestor'] }
  // )
  .refine(
    (data) => !data.isBidder || data.bidderProfile,
    { message: 'Bidder profile is required when registering as a Bidder', path: ['bidderProfile'] }
  );

// ─── Login Schema ───
export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

// ─── Refresh Token Schema ───
export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});
