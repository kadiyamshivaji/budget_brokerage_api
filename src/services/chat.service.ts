import { v4 as uuidv4 } from 'uuid';
import { supabase, raiseIfError } from '../config/db';
import { mapBidRow, mapRequestRow } from '../data/store';
import { ChatMessage } from '../types/marketplace.types';

/**
 * Get all chat messages for a specific bid from Supabase.
 */
export async function getChatMessages(bidId: string, userId: string): Promise<ChatMessage[]> {
  const { data: bidData, error: bidErr } = await supabase
    .from('bids')
    .select('*')
    .eq('id', bidId)
    .limit(1);
  raiseIfError(bidErr);

  if (!bidData || bidData.length === 0) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  const bid = mapBidRow(bidData[0]);

  const { data: reqData, error: reqErr } = await supabase
    .from('requests')
    .select('*')
    .eq('id', bid.requestId)
    .limit(1);
  raiseIfError(reqErr);

  if (!reqData || reqData.length === 0) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }
  const request = mapRequestRow(reqData[0]);

  if (bid.bidderId !== userId && request.requestorId !== userId) {
    throw { statusCode: 403, message: 'You are not a participant in this conversation' };
  }

  return bid.chatMessages;
}

/**
 * Send a chat message in a bid conversation in Supabase.
 */
export async function sendChatMessage(bidId: string, senderId: string, text: string): Promise<ChatMessage> {
  const { data: bidData, error: bidErr } = await supabase
    .from('bids')
    .select('*')
    .eq('id', bidId)
    .limit(1);
  raiseIfError(bidErr);

  if (!bidData || bidData.length === 0) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  const bid = mapBidRow(bidData[0]);

  const { data: reqData, error: reqErr } = await supabase
    .from('requests')
    .select('*')
    .eq('id', bid.requestId)
    .limit(1);
  raiseIfError(reqErr);

  if (!reqData || reqData.length === 0) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }
  const request = mapRequestRow(reqData[0]);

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

  const { error: updateErr } = await supabase
    .from('bids')
    .update({ chat_messages: updatedMessages })
    .eq('id', bidId);
  raiseIfError(updateErr, 'Failed to save chat message');

  return message;
}
