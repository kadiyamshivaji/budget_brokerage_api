import { Router } from 'express';
import { register, login, refresh, getMe } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { registrationUpload } from '../middleware/upload';

const router = Router();

// POST /api/auth/register — Public (Supports Multipart FormData and JSON)
router.post('/register', registrationUpload, register);

// POST /api/auth/login — Public
router.post('/login', login);

// POST /api/auth/refresh — Public
router.post('/refresh', refresh);

// GET /api/auth/me — Authenticated
router.get('/me', authenticate, getMe);

export default router;
