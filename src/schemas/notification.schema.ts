import { z } from 'zod';

// ─── Mark Notification Read Schema ───
export const markReadSchema = z.object({
  read: z.boolean().default(true),
});
