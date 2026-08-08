import { z } from 'zod';

// ─── Create Request Schema ───
export const createRequestSchema = z.object({
  category: z.string().min(1, 'Category is required'),
  title: z.string().min(3, 'Title must be at least 3 characters').max(200),
  textDescription: z.string().min(10, 'Description must be at least 10 characters'),
  photoUrls: z.array(z.string()).optional().default([]),
  audioUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  hasAudioRecording: z.boolean().optional().default(false),
  hasVideoRecording: z.boolean().optional().default(false),
  budgetINR: z.number().positive('Budget must be a positive number'),
  address: z.string().min(1, 'Address is required'),
  city: z.string().min(1, 'City is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Must be a 6-digit Indian pincode'),
});

// ─── Update Request Schema ───
export const updateRequestSchema = z.object({
  title: z.string().min(3).max(200).optional(),
  textDescription: z.string().min(10).optional(),
  photoUrls: z.array(z.string()).optional(),
  audioUrl: z.string().optional(),
  videoUrl: z.string().optional(),
  budgetINR: z.number().positive().optional(),
  address: z.string().min(1).optional(),
  city: z.string().min(1).optional(),
  pincode: z.string().regex(/^\d{6}$/).optional(),
  status: z.enum(['open', 'awarded', 'completed']).optional(),
});
