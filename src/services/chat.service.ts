import { v4 as uuidv4 } from 'uuid';
import { db } from '../data/store';
import { ChatMessage } from '../types/marketplace.types';

/**
 * Get all chat messages for a specific bid.
 */
export function getChatMessages(bidId: string, userId: string): ChatMessage[] {
  const bid = db.bids.find((b) => b.id === bidId);
  if (!bid) {
    throw { statusCode: 404, message: 'Bid not found' };
  }

  // Verify user is a participant (bidder or requestor of the parent request)
  const request = db.requests.find((r) => r.id === bid.requestId);
  if (!request) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }

  if (bid.bidderId !== userId && request.requestorId !== userId) {
    throw { statusCode: 403, message: 'You are not a participant in this conversation' };
  }

  return bid.chatMessages;
}

/**
 * Send a chat message in a bid conversation.
 */
export function sendChatMessage(bidId: string, senderId: string, text: string): ChatMessage {
  const bid = db.bids.find((b) => b.id === bidId);
  if (!bid) {
    throw { statusCode: 404, message: 'Bid not found' };
  }

  const request = db.requests.find((r) => r.id === bid.requestId);
  if (!request) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }

  // Determine sender role and validate participation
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

  bid.chatMessages.push(message);

  return message;
}
