import { Router } from 'express';
import { getUsers, getUser, updateStatus } from '../controllers/user.controller';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { updateUserStatusSchema } from '../schemas/bid.schema';

const router = Router();

// All user routes require authentication + admin role
router.use(authenticate, requireAdmin);

// GET /api/users?status=pending&role=bidder
router.get('/', getUsers);

// GET /api/users/:id
router.get('/:id', getUser);

// PATCH /api/users/:id/status
router.patch('/:id/status', validate(updateUserStatusSchema), updateStatus);

export default router;
