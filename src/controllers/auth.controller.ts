import { Request, Response } from 'express';
import { registerUser, loginUser, refreshAccessToken, getUserProfile } from '../services/auth.service';
import { sendSuccess, sendCreated, sendError, sendUnauthorized } from '../utils/apiResponse';

/**
 * POST /api/auth/register
 */
export function register(req: Request, res: Response): void {
  try {
    const result = registerUser(req.body);
    sendCreated(res, result, 'User registered successfully');
  } catch (error: any) {
    sendError(res, error.message || 'Registration failed', error.statusCode || 500);
  }
}

/**
 * POST /api/auth/login
 */
export function login(req: Request, res: Response): void {
  try {
    const { username, password } = req.body;
    const result = loginUser(username, password);
    sendSuccess(res, result, 'Login successful');
  } catch (error: any) {
    sendError(res, error.message || 'Login failed', error.statusCode || 500);
  }
}

/**
 * POST /api/auth/refresh
 */
export function refresh(req: Request, res: Response): void {
  try {
    const { refreshToken } = req.body;
    const result = refreshAccessToken(refreshToken);
    sendSuccess(res, result, 'Token refreshed successfully');
  } catch (error: any) {
    sendUnauthorized(res, 'Invalid or expired refresh token');
  }
}

/**
 * GET /api/auth/me
 */
export function getMe(req: Request, res: Response): void {
  try {
    const user = getUserProfile(req.user!.userId);
    sendSuccess(res, user);
  } catch (error: any) {
    sendError(res, error.message || 'Failed to get profile', error.statusCode || 500);
  }
}
