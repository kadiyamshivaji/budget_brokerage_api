import { Router } from 'express';
import { getBids, getBid, createBid, award } from '../controllers/bid.controller';
import { authenticate, requireBidder } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { submitBidSchema } from '../schemas/bid.schema';

const router = Router();

// All bid routes require authentication
router.use(authenticate);

// GET /api/bids?requestId=req-1&bidderId=user-101
router.get('/', getBids);

// GET /api/bids/:id
router.get('/:id', getBid);

// POST /api/bids — Approved Bidder only
router.post('/', requireBidder, validate(submitBidSchema), createBid);

// POST /api/bids/:id/award — Request Owner (enforced in service)
router.post('/:id/award', award);

export default router;
