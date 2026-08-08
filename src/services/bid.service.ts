import { v4 as uuidv4 } from 'uuid';
import { db } from '../data/store';
import { Bid, AppNotification } from '../types/marketplace.types';

interface SubmitBidInput {
  requestId: string;
  quoteAmount: number;
  estimatedTime: string;
  proposalMessage: string;
}

/**
 * List bids with optional filters.
 */
export function listBids(filters?: { requestId?: string; bidderId?: string }) {
  let bids = db.bids;

  if (filters?.requestId) {
    bids = bids.filter((b) => b.requestId === filters.requestId);
  }
  if (filters?.bidderId) {
    bids = bids.filter((b) => b.bidderId === filters.bidderId);
  }

  return bids;
}

/**
 * Get a single bid by ID with chat messages.
 */
export function getBidById(bidId: string) {
  const bid = db.bids.find((b) => b.id === bidId);
  if (!bid) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  return bid;
}

/**
 * Submit a new bid on a job request.
 * Only approved bidders whose category matches can bid.
 */
export function submitBid(bidderId: string, input: SubmitBidInput): Bid {
  const bidder = db.users.find((u) => u.id === bidderId);
  if (!bidder) {
    throw { statusCode: 404, message: 'Bidder not found' };
  }

  if (bidder.status !== 'approved') {
    throw { statusCode: 403, message: 'Only approved bidders can submit bids' };
  }

  const request = db.requests.find((r) => r.id === input.requestId);
  if (!request) {
    throw { statusCode: 404, message: 'Job request not found' };
  }

  if (request.status !== 'open') {
    throw { statusCode: 400, message: 'This request is no longer accepting bids' };
  }

  // Check category match
  if (bidder.bidderProfile?.category?.toLowerCase() !== request.category.toLowerCase()) {
    throw { statusCode: 400, message: `Your category (${bidder.bidderProfile?.category}) does not match the request category (${request.category})` };
  }

  // Check if bidder already placed a bid on this request
  const existingBid = db.bids.find((b) => b.requestId === input.requestId && b.bidderId === bidderId);
  if (existingBid) {
    throw { statusCode: 409, message: 'You have already submitted a bid for this request' };
  }

  const newBid: Bid = {
    id: `bid-${uuidv4().slice(0, 8)}`,
    requestId: input.requestId,
    bidderId,
    bidderName: `${bidder.firstName} ${bidder.lastName}`,
    bidderPhone: bidder.phoneNumber,
    category: bidder.bidderProfile?.category || request.category,
    quoteAmount: input.quoteAmount,
    estimatedTime: input.estimatedTime,
    proposalMessage: input.proposalMessage,
    status: 'submitted',
    chatMessages: [],
    createdAt: new Date().toISOString(),
  };

  db.bids.unshift(newBid);

  // Notify the requestor about the new bid
  const notification: AppNotification = {
    id: `notif-${Date.now()}`,
    userId: request.requestorId,
    title: '📩 New Bid Received!',
    message: `${newBid.bidderName} submitted a bid of ₹${newBid.quoteAmount} for "${request.title}".`,
    type: 'new_bid',
    read: false,
    relatedRequestId: request.id,
    relatedBidId: newBid.id,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notification);

  return newBid;
}

/**
 * Award a bid as the winner.
 * Replicates the frontend's acceptBidAndNotify logic:
 * 1. Set winning bid → status: 'won'
 * 2. Set all other bids for same request → status: 'rejected'
 * 3. Update request → status: 'awarded', selectedBidId, winningBidderName
 * 4. Create notification → "🎉 You have won a bid!" for the winner
 */
export function awardBid(bidId: string, requestorId: string) {
  const bid = db.bids.find((b) => b.id === bidId);
  if (!bid) {
    throw { statusCode: 404, message: 'Bid not found' };
  }

  const request = db.requests.find((r) => r.id === bid.requestId);
  if (!request) {
    throw { statusCode: 404, message: 'Associated request not found' };
  }

  // Verify the caller owns the request
  if (request.requestorId !== requestorId) {
    throw { statusCode: 403, message: 'Only the request owner can award bids' };
  }

  if (request.status !== 'open') {
    throw { statusCode: 400, message: 'This request has already been awarded or completed' };
  }

  // 1. Set winning bid status to 'won'
  bid.status = 'won';

  // 2. Reject all other bids for the same request
  db.bids.forEach((b) => {
    if (b.requestId === bid.requestId && b.id !== bidId) {
      b.status = 'rejected';
    }
  });

  // 3. Update request status
  request.status = 'awarded';
  request.selectedBidId = bidId;
  request.winningBidderName = bid.bidderName;

  // 4. Create winner notification
  const notification: AppNotification = {
    id: `notif-${Date.now()}`,
    userId: bid.bidderId,
    title: '🎉 You have won a bid!',
    message: `Congratulations ${bid.bidderName}! Requestor ${request.requestorName} selected your bid of ₹${bid.quoteAmount} for "${request.title}".`,
    type: 'bid_won',
    read: false,
    relatedRequestId: request.id,
    relatedBidId: bidId,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notification);

  return {
    request,
    winningBid: bid,
    notification,
  };
}
