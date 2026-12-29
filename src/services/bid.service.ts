import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db';
import { mapBidRow, mapRequestRow, USER_SELECT_SQL, mapUserWithBidderRow, mapNotificationRow } from '../data/store';
import { Bid, AppNotification } from '../types/marketplace.types';

interface SubmitBidInput {
  requestId: string;
  quoteAmount: number;
  estimatedTime: string;
  proposalMessage: string;
}

/**
 * List bids with optional filters from PostgreSQL.
 */
// export async function listBids(filters?: { requestId?: string; bidderId?: string }) {
//   let sql = 'SELECT * FROM bids WHERE 1=1';
//   const params: any[] = [];

//   if (filters?.requestId) {
//     params.push(filters.requestId);
//     sql += ` AND request_id = $${params.length}`;
//   }
//   if (filters?.bidderId) {
//     params.push(filters.bidderId);
//     sql += ` AND bidder_id = $${params.length}`;
//   }

//   sql += ' ORDER BY created_at DESC';

//   const res = await query(sql, params);
//   return res.rows.map(mapBidRow);
// }

export async function listBids(filters?: {
  requestId?: string;
  bidderId?: string;
}) {
  let sql = `
    SELECT
      b.*,
      jsonb_build_object(
        'firstName', u.first_name,
        'lastName', u.last_name,
        'phoneNumber', u.phone_number,
        'email', u.email,
        'bidderProfile', jsonb_build_object(
          'category', u.bidder_profile->>'category',
          'experienceYears', u.bidder_profile->>'experienceYears',
          'experienceDetails', u.bidder_profile->>'experienceDetails',
          'bio', u.bidder_profile->>'bio',
          'photoUrl', u.bidder_profile->>'photoUrl'
        )
      ) AS bidder
    FROM bids b
    LEFT JOIN users u ON b.bidder_id = u.id
    WHERE 1=1
  `;

  const params: any[] = [];

  if (filters?.requestId) {
    params.push(filters.requestId);
    sql += ` AND b.request_id = $${params.length}`;
  }

  if (filters?.bidderId) {
    params.push(filters.bidderId);
    sql += ` AND b.bidder_id = $${params.length}`;
  }

  sql += ' ORDER BY b.created_at DESC';

  const res = await query(sql, params);

  return res.rows.map(mapBidRow);
}

/**
 * Get a single bid by ID with chat messages from PostgreSQL.
 */
export async function getBidById(bidId: string) {
  const res = await query('SELECT * FROM bids WHERE id = $1', [bidId]);
  if (res.rows.length === 0) {
    throw { statusCode: 404, message: 'Bid not found' };
  }
  return mapBidRow(res.rows[0]);
}

/**
 * Submit a new bid on a job request into PostgreSQL.
 */
export async function submitBid(bidderId: string, input: SubmitBidInput): Promise<Bid> {
  const userRes = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [bidderId]);
  if (userRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Bidder not found' };
  }
  const bidder = mapUserWithBidderRow(userRes.rows[0]);

  if (bidder.status !== 'approved') {
    throw { statusCode: 403, message: 'Only approved bidders can submit bids' };
  }

  const reqRes = await query('SELECT * FROM requests WHERE id = $1', [input.requestId]);
  if (reqRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Job request not found' };
  }
  const request = mapRequestRow(reqRes.rows[0]);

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
  const existingBidRes = await query('SELECT id FROM bids WHERE request_id = $1 AND bidder_id = $2', [input.requestId, bidderId]);
  if (existingBidRes.rows.length > 0) {
    throw { statusCode: 409, message: 'You have already submitted a bid for this request' };
  }

  const bidId = `bid-${uuidv4().slice(0, 8)}`;
  const createdAt = new Date().toISOString();

  const insertBidRes = await query(
    `INSERT INTO bids (id, request_id, bidder_id, bidder_name, bidder_phone, category, quote_amount, estimated_time, proposal_message, status, chat_messages, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     RETURNING *`,
    [
      bidId,
      input.requestId,
      bidderId,
      `${bidder.firstName} ${bidder.lastName}`,
      bidder.phoneNumber,
      bidder.bidderProfile?.category || request.category,
      input.quoteAmount,
      input.estimatedTime,
      input.proposalMessage,
      'submitted',
      '[]',
      createdAt,
    ]
  );

  const newBid = mapBidRow(insertBidRes.rows[0]);

  // Notify requestor
  const notifId = `notif-${Date.now()}`;
  await query(
    `INSERT INTO notifications (id, user_id, title, message, type, read, related_request_id, related_bid_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      notifId,
      request.requestorId,
      '📩 New Bid Received!',
      `${newBid.bidderName} submitted a bid of ₹${newBid.quoteAmount} for "${request.title}".`,
      'new_bid',
      false,
      request.id,
      newBid.id,
      createdAt,
    ]
  );

  return newBid;
}

/**
 * Award a bid in PostgreSQL.
 */
export async function awardBid(bidId: string, requestorId: string) {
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

  if (request.requestorId !== requestorId) {
    throw { statusCode: 403, message: 'Only the request owner can award bids' };
  }

  if (request.status !== 'open') {
    throw { statusCode: 400, message: 'This request has already been awarded or completed' };
  }

  // 1. Set winning bid status to 'won'
  await query("UPDATE bids SET status = 'won' WHERE id = $1", [bidId]);

  // 2. Reject all other bids for the same request
  await query("UPDATE bids SET status = 'rejected' WHERE request_id = $1 AND id != $2", [bid.requestId, bidId]);

  // 3. Update request status
  const updatedReqRes = await query(
    "UPDATE requests SET status = 'awarded', selected_bid_id = $1, winning_bidder_name = $2 WHERE id = $3 RETURNING *",
    [bidId, bid.bidderName, bid.requestId]
  );

  // 4. Create winner notification
  const notifId = `notif-${Date.now()}`;
  const createdAt = new Date().toISOString();

  const notifRes = await query(
    `INSERT INTO notifications (id, user_id, title, message, type, read, related_request_id, related_bid_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      notifId,
      bid.bidderId,
      '🎉 You have won a bid!',
      `Congratulations ${bid.bidderName}! Requestor ${request.requestorName} selected your bid of ₹${bid.quoteAmount} for "${request.title}".`,
      'bid_won',
      false,
      request.id,
      bidId,
      createdAt,
    ]
  );

  return {
    request: mapRequestRow(updatedReqRes.rows[0]),
    winningBid: { ...bid, status: 'won' as const },
    notification: mapNotificationRow(notifRes.rows[0]),
  };
}
