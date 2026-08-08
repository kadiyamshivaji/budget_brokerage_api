import { z } from 'zod';

// ─── Submit Bid Schema ───
export const submitBidSchema = z.object({
  requestId: z.string().min(1, 'Request ID is required'),
  quoteAmount: z.number().positive('Quote amount must be positive'),
  estimatedTime: z.string().min(1, 'Estimated time is required'),
  proposalMessage: z.string().min(5, 'Proposal message must be at least 5 characters'),
});

// ─── Send Chat Message Schema ───
export const sendChatMessageSchema = z.object({
  text: z.string().min(1, 'Message text is required'),
});

// ─── Update User Status Schema (Admin) ───
export const updateUserStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected'], {
    errorMap: () => ({ message: 'Status must be pending, approved, or rejected' }),
  }),
  adminNote: z.string().min(1, 'Admin note is required'),
});
