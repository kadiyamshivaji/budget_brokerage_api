import { v4 as uuidv4 } from 'uuid';
import { supabase, raiseIfError } from '../config/db';
import { mapBidRow, mapRequestRow, USER_SELECT, mapUserWithBidderRow, mapNotificationRow, attachBidderProfiles } from '../data/store';
import { Bid } from '../types/marketplace.types';

interface SubmitBidInput {
  requestId: string;
  quoteAmount: number;
  estimatedTime: string;
  proposalMessage: string;
}

/** Build the `bidder` sub-object attached to each bid in listBids. */
function buildBidderSummary(user: any) {
  if (!user) return null;
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    phoneNumber: user.phoneNumber,
    email: user.email,
    bidderProfile: user.bidderProfile
      ? {
        category: user.bidderProfile.category,
        experienceYears: user.bidderProfile.experienceYears,
        experienceDetails: user.bidderProfile.experienceDetails,
        bio: user.bidderProfile.bio,
        photoUrl: user.bidderProfile.photoUrl,
      }
      : undefined,
  };
}

/**
 * List bids with optional filters from Supabase, enriched with bidder info.
 */
export async function listBids(filters?: {
  requestId?: string;
  bidderId?: string;
}) {
  let query = supabase.from('bids').select('*');

  if (filters?.requestId) {
    query = query.eq('request_id', filters.requestId);
  }
  if (filters?.bidderId) {
    query = query.eq('bidder_id', filters.bidderId);
  }

  const { data: bidRows, error: bidErr } = await query.order('created_at', { ascending: false });
  raiseIfError(bidErr);

  const bids = (bidRows || []).map(mapBidRow);
  if (bids.length === 0) return bids;

  // Fetch bidder users in one query and attach the summary object
  const bidderIds = Array.from(new Set(bids.map((b) => b.bidderId)));
  const { data: userRows, error: userErr } = await supabase
    .from('users')
    .select(USER_SELECT)
    .in('id', bidderIds);
  raiseIfError(userErr);

  const biddersById = new Map<string, any>();
  const enrichedUserRows = await attachBidderProfiles(userRows || []);
  for (const row of enrichedUserRows) {
    biddersById.set(row.id, mapUserWithBidderRow(row));
  }

  return bids.map((b) => ({
    ...b,
    bidder: buildBidderSummary(biddersById.get(b.bidderId)),
  }));
}

/**
 * Get a single bid by ID with chat messages from Supabase.
 */
export async function getBidById(bidId: string) {
  const { data, error } = await supabase
    .from('bids')
    .select('*')
    .eq('id', bidId)
    .limit(1);
  raiseIfError(error);

  if (!data || data.length === 0) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  return mapBidRow(data[0]);
}

/**
 * Submit a new bid on a job request into Supabase.
 */
export async function submitBid(bidderId: string, input: SubmitBidInput): Promise<Bid> {
  const { data: userData, error: userErr } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('id', bidderId)
    .limit(1);
  raiseIfError(userErr);

  if (!userData || userData.length === 0) {
    throw { statusCode: 404, message: 'Bidder not found' };
  }
  const [enrichedBidderRow] = await attachBidderProfiles(userData);
  const bidder = mapUserWithBidderRow(enrichedBidderRow);

  if (bidder.status !== 'approved') {
    throw { statusCode: 403, message: 'Only approved bidders can submit bids' };
  }

  const { data: reqData, error: reqErr } = await supabase
    .from('requests')
    .select('*')
    .eq('id', input.requestId)
    .limit(1);
  raiseIfError(reqErr);

  if (!reqData || reqData.length === 0) {
    throw { statusCode: 404, message: 'Job request not found' };
  }
  const request = mapRequestRow(reqData[0]);

  if (request.status !== 'open') {
    throw { statusCode: 400, message: 'This request is no longer accepting bids' };
  }

  // Check category match
  if (bidder.bidderProfile?.category?.toLowerCase() !== request.category.toLowerCase()) {
    throw {
      statusCode: 400,
      message: `Your category (${bidder.bidderProfile?.category}) does not match the request category (${request.category})`,
    };
  }

  // Check if bidder already placed a bid on this request
  const { data: existingBidData, error: existingBidErr } = await supabase
    .from('bids')
    .select('id')
    .eq('request_id', input.requestId)
    .eq('bidder_id', bidderId)
    .limit(1);
  raiseIfError(existingBidErr);

  if (existingBidData && existingBidData.length > 0) {
    throw { statusCode: 409, message: 'You have already submitted a bid for this request' };
  }

  const bidId = `bid-${uuidv4().slice(0, 8)}`;
  const createdAt = new Date().toISOString();

  const { data: insertBidData, error: insertBidErr } = await supabase
    .from('bids')
    .insert({
      id: bidId,
      request_id: input.requestId,
      bidder_id: bidderId,
      bidder_name: `${bidder.firstName} ${bidder.lastName}`,
      bidder_phone: bidder.phoneNumber,
      category: bidder.bidderProfile?.category || request.category,
      quote_amount: input.quoteAmount,
      estimated_time: input.estimatedTime,
      proposal_message: input.proposalMessage,
      status: 'submitted',
      chat_messages: [],
      created_at: createdAt,
    })
    .select('*');
  raiseIfError(insertBidErr, 'Failed to submit bid');

  if (!insertBidData || insertBidData.length === 0) {
    throw { statusCode: 500, message: 'Failed to submit bid' };
  }

  const newBid = mapBidRow(insertBidData[0]);

  // Notify requestor
  const notifId = `notif-${Date.now()}`;
  const { error: notifErr } = await supabase.from('notifications').insert({
    id: notifId,
    user_id: request.requestorId,
    title: '📩 New Bid Received!',
    message: `${newBid.bidderName} submitted a bid of ₹${newBid.quoteAmount} for "${request.title}".`,
    type: 'new_bid',
    read: false,
    related_request_id: request.id,
    related_bid_id: newBid.id,
    created_at: createdAt,
  });
  if (notifErr) {
    console.error('Failed to create new-bid notification:', notifErr.message);
  }

  return newBid;
}

/**
 * Award a bid in Supabase.
 */
export async function awardBid(bidId: string, requestorId: string) {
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

  if (request.requestorId !== requestorId) {
    throw { statusCode: 403, message: 'Only the request owner can award bids' };
  }

  if (request.status !== 'open') {
    throw { statusCode: 400, message: 'This request has already been awarded or completed' };
  }

  // 1. Set winning bid status to 'won'
  const { error: winErr } = await supabase
    .from('bids')
    .update({ status: 'won' })
    .eq('id', bidId);
  raiseIfError(winErr, 'Failed to award bid');

  // 2. Reject all other bids for the same request
  const { error: rejectErr } = await supabase
    .from('bids')
    .update({ status: 'rejected' })
    .eq('request_id', bid.requestId)
    .neq('id', bidId);
  raiseIfError(rejectErr, 'Failed to reject other bids');

  // 3. Update request status
  const { data: updatedReqData, error: updatedReqErr } = await supabase
    .from('requests')
    .update({
      status: 'awarded',
      selected_bid_id: bidId,
      winning_bidder_name: bid.bidderName,
    })
    .eq('id', bid.requestId)
    .select('*');
  raiseIfError(updatedReqErr, 'Failed to update request');

  // 4. Create winner notification
  const notifId = `notif-${Date.now()}`;
  const createdAt = new Date().toISOString();

  const { data: notifData, error: notifErr } = await supabase
    .from('notifications')
    .insert({
      id: notifId,
      user_id: bid.bidderId,
      title: '🎉 You have won a bid!',
      message: `Congratulations ${bid.bidderName}! Requestor ${request.requestorName} selected your bid of ₹${bid.quoteAmount} for "${request.title}".`,
      type: 'bid_won',
      read: false,
      related_request_id: request.id,
      related_bid_id: bidId,
      created_at: createdAt,
    })
    .select('*');
  raiseIfError(notifErr, 'Failed to create winner notification');

  return {
    request: mapRequestRow((updatedReqData || [])[0]),
    winningBid: { ...bid, status: 'won' as const },
    notification: mapNotificationRow((notifData || [])[0]),
  };
}
