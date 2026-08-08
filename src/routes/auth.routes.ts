import { Router } from 'express';
import { register, login, refresh, getMe } from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { registerSchema, loginSchema, refreshTokenSchema } from '../schemas/auth.schema';

const router = Router();

// POST /api/auth/register — Public
router.post('/register', validate(registerSchema), register);

// POST /api/auth/login — Public
router.post('/login', validate(loginSchema), login);

// POST /api/auth/refresh — Public
router.post('/refresh', validate(refreshTokenSchema), refresh);

// GET /api/auth/me — Authenticated
router.get('/me', authenticate, getMe);

export default router;
