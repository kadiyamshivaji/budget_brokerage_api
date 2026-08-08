import { Request, Response } from 'express';
import { listUsers, getUserById, updateUserStatus } from '../services/user.service';
import { sendSuccess, sendError } from '../utils/apiResponse';

/**
 * GET /api/users
 * Query params: ?status=pending&role=bidder
 */
export function getUsers(req: Request, res: Response): void {
  try {
    const { status, role } = req.query;
    const users = listUsers({
      status: status as string | undefined,
      role: role as string | undefined,
    });
    sendSuccess(res, users);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * GET /api/users/:id
 */
export function getUser(req: Request, res: Response): void {
  try {
    const user = getUserById(req.params.id);
    sendSuccess(res, user);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * PATCH /api/users/:id/status
 * Body: { status: 'approved' | 'pending' | 'rejected', adminNote: string }
 */
export function updateStatus(req: Request, res: Response): void {
  try {
    const { status, adminNote } = req.body;
    const user = updateUserStatus(req.params.id, status, adminNote);
    sendSuccess(res, user, `User status updated to ${status}`);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}
