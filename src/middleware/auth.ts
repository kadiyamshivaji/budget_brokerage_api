import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, JwtPayload } from '../utils/jwt';
import { sendUnauthorized, sendForbidden } from '../utils/apiResponse';

// Extend Express Request to include user payload
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

/**
 * Authenticate middleware: Extracts Bearer token from Authorization header,
 * verifies it, and attaches decoded payload to req.user.
 */
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendUnauthorized(res, 'Access token is required');
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyAccessToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    sendUnauthorized(res, 'Invalid or expired access token');
  }
}

/**
 * Require admin role.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user?.isAdmin) {
    sendForbidden(res, 'Admin access required');
    return;
  }
  next();
}

/**
 * Require bidder role.
 */
export function requireBidder(req: Request, res: Response, next: NextFunction): void {
  if (!req.user?.isBidder) {
    sendForbidden(res, 'Bidder access required');
    return;
  }
  next();
}

/**
 * Require requestor role.
 */
export function requireRequestor(req: Request, res: Response, next: NextFunction): void {
  if (!req.user?.isRequestor) {
    sendForbidden(res, 'Requestor access required');
    return;
  }
  next();
}
