import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db';
import { mapBidRow, mapRequestRow } from '../data/store';
import { ChatMessage } from '../types/marketplace.types';

/**
 * Get all chat messages for a specific bid from PostgreSQL.
 */
export async function getChatMessages(bidId: string, userId: string): Promise<ChatMessage[]> {
  const bidRes = await query('SELECT * FROM bids WHERE id = $1', [bidId]);
  if (bidRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  const bid = mapBidRow(bidRes.rows[0]);

  const reqRes = await query('SELECT * FROM requests WHERE id = $1', [bid.requestId]);
  if (reqRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }
  const request = mapRequestRow(reqRes.rows[0]);

  if (bid.bidderId !== userId && request.requestorId !== userId) {
    throw { statusCode: 403, message: 'You are not a participant in this conversation' };
  }

  return bid.chatMessages;
}

/**
 * Send a chat message in a bid conversation in PostgreSQL.
 */
export async function sendChatMessage(bidId: string, senderId: string, text: string): Promise<ChatMessage> {
  const bidRes = await query('SELECT * FROM bids WHERE id = $1', [bidId]);
  if (bidRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  const bid = mapBidRow(bidRes.rows[0]);

  const reqRes = await query('SELECT * FROM requests WHERE id = $1', [bid.requestId]);
  if (reqRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }
  const request = mapRequestRow(reqRes.rows[0]);

  let senderRole: 'requestor' | 'bidder';
  let senderName: string;

  if (bid.bidderId === senderId) {
    senderRole = 'bidder';
    senderName = bid.bidderName;
  } else if (request.requestorId === senderId) {
    senderRole = 'requestor';
    senderName = request.requestorName;
  } else {
    throw { statusCode: 403, message: 'You are not a participant in this conversation' };
  }

  const message: ChatMessage = {
    id: `msg-${uuidv4().slice(0, 8)}`,
    senderId,
    senderName,
    senderRole,
    text,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
  };

  const updatedMessages = [...bid.chatMessages, message];

  await query('UPDATE bids SET chat_messages = $1 WHERE id = $2', [JSON.stringify(updatedMessages), bidId]);

  return message;
}
