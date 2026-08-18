import { Request, Response } from 'express';
import { getChatMessages, sendChatMessage } from '../services/chat.service';
import { sendSuccess, sendCreated, sendError } from '../utils/apiResponse';

/**
 * GET /api/chats/bid/:bidId
 */
export async function getMessages(req: Request, res: Response): Promise<void> {
  try {
    const messages = await getChatMessages(req.params.bidId, req.user!.userId);
    sendSuccess(res, messages);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * POST /api/chats/bid/:bidId
 */
export async function postMessage(req: Request, res: Response): Promise<void> {
  try {
    const message = await sendChatMessage(req.params.bidId, req.user!.userId, req.body.text);
    sendCreated(res, message, 'Message sent');
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}
