import { Response } from 'express';

/**
 * Standardized API response format.
 * All endpoints return { success, message, data }.
 */
export function sendSuccess(res: Response, data: any, message = 'Success', statusCode = 200): void {
  res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(res: Response, message = 'Internal Server Error', statusCode = 500, errors?: any): void {
  res.status(statusCode).json({
    success: false,
    message,
    errors: errors || null,
  });
}

export function sendCreated(res: Response, data: any, message = 'Created successfully'): void {
  sendSuccess(res, data, message, 201);
}

export function sendNotFound(res: Response, message = 'Resource not found'): void {
  sendError(res, message, 404);
}

export function sendUnauthorized(res: Response, message = 'Unauthorized'): void {
  sendError(res, message, 401);
}

export function sendForbidden(res: Response, message = 'Forbidden'): void {
  sendError(res, message, 403);
}

export function sendBadRequest(res: Response, message = 'Bad request', errors?: any): void {
  sendError(res, message, 400, errors);
}
