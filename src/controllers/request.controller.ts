import { Request, Response } from 'express';
import { listRequests, getRequestById, createRequest, updateRequest } from '../services/request.service';
import { sendSuccess, sendCreated, sendError } from '../utils/apiResponse';

/**
 * GET /api/requests
 * Query params: ?category=Plumber&status=open&pincode=560103&requestorId=user-104
 */
export async function getRequests(req: Request, res: Response): Promise<void> {
  try {
    const { category, status, pincode, requestorId } = req.query;
    const requests = await listRequests({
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
export async function getRequest(req: Request, res: Response): Promise<void> {
  try {
    const request = await getRequestById(req.params.id);
    sendSuccess(res, request);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * POST /api/requests
 */
export async function createNewRequest(req: Request, res: Response): Promise<void> {
  try {
    const request = await createRequest(req.user!.userId, req.body);
    sendCreated(res, request, 'Job request created successfully');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * PATCH /api/requests/:id
 */
export async function updateExistingRequest(req: Request, res: Response): Promise<void> {
  try {
    const request = await updateRequest(req.params.id, req.user!.userId, req.body);
    sendSuccess(res, request, 'Request updated successfully');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}
