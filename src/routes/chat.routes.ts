import { Router } from 'express';
import { getMessages, postMessage } from '../controllers/chat.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { sendChatMessageSchema } from '../schemas/bid.schema';

const router = Router();

// All chat routes require authentication
router.use(authenticate);

// GET /api/chats/bid/:bidId
router.get('/bid/:bidId', getMessages);

// POST /api/chats/bid/:bidId
router.post('/bid/:bidId', validate(sendChatMessageSchema), postMessage);

export default router;
