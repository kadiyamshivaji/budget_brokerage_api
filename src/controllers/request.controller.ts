import { Request, Response } from 'express';
import { listRequests, getRequestById, createRequest, updateRequest } from '../services/request.service';
import { sendSuccess, sendCreated, sendError } from '../utils/apiResponse';

/**
 * GET /api/requests
 * Query params: ?category=Plumber&status=open&pincode=560103&requestorId=user-104
 */
export function getRequests(req: Request, res: Response): void {
  try {
    const { category, status, pincode, requestorId } = req.query;
    const requests = listRequests({
      category: category as string | undefined,
      status: status as string | undefined,
      pincode: pincode as string | undefined,
      requestorId: requestorId as string | undefined,
    });
    sendSuccess(res, requests);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * GET /api/requests/:id
 */
export function getRequest(req: Request, res: Response): void {
  try {
    const request = getRequestById(req.params.id);
    sendSuccess(res, request);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * POST /api/requests
 */
export function createNewRequest(req: Request, res: Response): void {
  try {
    const request = createRequest(req.user!.userId, req.body);
    sendCreated(res, request, 'Job request created successfully');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * PATCH /api/requests/:id
 */
export function updateExistingRequest(req: Request, res: Response): void {
  try {
    const request = updateRequest(req.params.id, req.user!.userId, req.body);
    sendSuccess(res, request, 'Request updated successfully');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}
