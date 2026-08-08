import { Request, Response } from 'express';
import { listBids, getBidById, submitBid, awardBid } from '../services/bid.service';
import { sendSuccess, sendCreated, sendError } from '../utils/apiResponse';

/**
 * GET /api/bids
 * Query params: ?requestId=req-1&bidderId=user-101
 */
export function getBids(req: Request, res: Response): void {
  try {
    const { requestId, bidderId } = req.query;
    const bids = listBids({
      requestId: requestId as string | undefined,
      bidderId: bidderId as string | undefined,
    });
    sendSuccess(res, bids);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * GET /api/bids/:id
 */
export function getBid(req: Request, res: Response): void {
  try {
    const bid = getBidById(req.params.id);
    sendSuccess(res, bid);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * POST /api/bids
 */
export function createBid(req: Request, res: Response): void {
  try {
    const bid = submitBid(req.user!.userId, req.body);
    sendCreated(res, bid, 'Bid submitted successfully');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * POST /api/bids/:id/award
 */
export function award(req: Request, res: Response): void {
  try {
    const result = awardBid(req.params.id, req.user!.userId);
    sendSuccess(res, result, 'Bid awarded successfully! Winner has been notified.');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}
