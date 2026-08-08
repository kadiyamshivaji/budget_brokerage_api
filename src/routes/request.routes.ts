import { Router } from 'express';
import { getRequests, getRequest, createNewRequest, updateExistingRequest } from '../controllers/request.controller';
import { authenticate, requireRequestor } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createRequestSchema, updateRequestSchema } from '../schemas/request.schema';

const router = Router();

// All request routes require authentication
router.use(authenticate);

// GET /api/requests?category=Plumber&status=open&pincode=560103
router.get('/', getRequests);

// GET /api/requests/:id
router.get('/:id', getRequest);

// POST /api/requests — Requestor only
router.post('/', requireRequestor, validate(createRequestSchema), createNewRequest);

// PATCH /api/requests/:id — Owner only (enforced in service)
router.patch('/:id', validate(updateRequestSchema), updateExistingRequest);

export default router;
