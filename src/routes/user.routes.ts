import { Router } from 'express';
import { getUsers, getUser, updateStatus, updateProfile, uploadMedia } from '../controllers/user.controller';
import { authenticate, requireAdmin } from '../middleware/auth';
import { mediaUpload } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { updateUserStatusSchema } from '../schemas/bid.schema';

const router = Router();

// All user routes require authentication
router.use(authenticate);

// POST /api/users/upload — Upload media files (photos, videos)
router.post('/upload', mediaUpload, uploadMedia);

// PATCH /api/users/profile — Update current user profile & upload photo/videos
router.patch('/profile', mediaUpload, updateProfile);

// GET /api/users/:id — Get user profile by ID (Accessible by any authenticated user)
router.get('/:id', getUser);

// GET /api/users?status=pending&role=bidder — Admin only
router.get('/', requireAdmin, getUsers);

// PATCH /api/users/:id/status — Admin only
router.patch('/:id/status', requireAdmin, validate(updateUserStatusSchema), updateStatus);

export default router;

