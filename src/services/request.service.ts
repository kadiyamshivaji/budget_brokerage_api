import { v4 as uuidv4 } from 'uuid';
import { query } from '../config/db';
import { mapRequestRow, mapBidRow, USER_SELECT_SQL, mapUserWithBidderRow } from '../data/store';
import { JobRequest } from '../types/marketplace.types';

interface CreateRequestInput {
  category: string;
  title: string;
  textDescription: string;
  photoUrls?: string[];
  audioUrl?: string;
  videoUrl?: string;
  hasAudioRecording?: boolean;
  hasVideoRecording?: boolean;
  budgetINR: number;
  address: string;
  city: string;
  pincode: string;
}

/**
 * List all job requests with optional filters from PostgreSQL.
 */
export async function listRequests(filters?: { category?: string; status?: string; pincode?: string; requestorId?: string }) {
  let sql = 'SELECT * FROM requests WHERE 1=1';
  const params: any[] = [];

  if (filters?.category) {
    params.push(filters.category.toLowerCase());
    sql += ` AND LOWER(category) = $${params.length}`;
  }
  if (filters?.status) {
    params.push(filters.status);
    sql += ` AND status = $${params.length}`;
  }
  if (filters?.pincode) {
    params.push(filters.pincode);
    sql += ` AND location->>'pincode' = $${params.length}`;
  }
  if (filters?.requestorId) {
    params.push(filters.requestorId);
    sql += ` AND requestor_id = $${params.length}`;
  }

  sql += ' ORDER BY created_at DESC';

  const res = await query(sql, params);
  return res.rows.map(mapRequestRow);
}

/**
 * Get a single request by ID from PostgreSQL, including its bids.
 */
export async function getRequestById(requestId: string) {
  const reqRes = await query('SELECT * FROM requests WHERE id = $1', [requestId]);
  if (reqRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  const request = mapRequestRow(reqRes.rows[0]);

  const bidsRes = await query('SELECT * FROM bids WHERE request_id = $1 ORDER BY created_at DESC', [requestId]);
  const bids = bidsRes.rows.map(mapBidRow);

  return { ...request, bids };
}

/**
 * Create a new job request in PostgreSQL.
 */
export async function createRequest(requestorId: string, input: CreateRequestInput): Promise<JobRequest> {
  const userRes = await query(`${USER_SELECT_SQL} WHERE u.id = $1`, [requestorId]);
  if (userRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Requestor not found' };
  }

  const requestor = mapUserWithBidderRow(userRes.rows[0]);
  const requestId = `req-${uuidv4().slice(0, 8)}`;
  const media = {
    textDescription: input.textDescription,
    photoUrls: input.photoUrls || [],
    audioUrl: input.audioUrl,
    videoUrl: input.videoUrl,
    hasAudioRecording: input.hasAudioRecording || false,
    hasVideoRecording: input.hasVideoRecording || false,
  };
  const location = {
    address: input.address,
    city: input.city,
    pincode: input.pincode,
  };
  const createdAt = new Date().toISOString();

  const insertRes = await query(
    `INSERT INTO requests (id, requestor_id, requestor_name, requestor_phone, category, title, media, budget_inr, location, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      requestId,
      requestorId,
      `${requestor.firstName} ${requestor.lastName}`,
      requestor.phoneNumber,
      input.category,
      input.title,
      JSON.stringify(media),
      input.budgetINR,
      JSON.stringify(location),
      'open',
      createdAt,
    ]
  );

  return mapRequestRow(insertRes.rows[0]);
}

/**
 * Update a job request in PostgreSQL (only by owner).
 */
export async function updateRequest(requestId: string, requestorId: string, updates: Partial<CreateRequestInput> & { status?: string }) {
  const reqRes = await query('SELECT * FROM requests WHERE id = $1', [requestId]);
  if (reqRes.rows.length === 0) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  const request = mapRequestRow(reqRes.rows[0]);
  if (request.requestorId !== requestorId) {
    throw { statusCode: 403, message: 'You can only update your own requests' };
  }

  if (updates.title) request.title = updates.title;
  if (updates.textDescription) request.media.textDescription = updates.textDescription;
  if (updates.photoUrls) request.media.photoUrls = updates.photoUrls;
  if (updates.audioUrl !== undefined) request.media.audioUrl = updates.audioUrl;
  if (updates.videoUrl !== undefined) request.media.videoUrl = updates.videoUrl;
  if (updates.budgetINR) request.budgetINR = updates.budgetINR;
  if (updates.address) request.location.address = updates.address;
  if (updates.city) request.location.city = updates.city;
  if (updates.pincode) request.location.pincode = updates.pincode;
  if (updates.status) request.status = updates.status as any;

  const updateRes = await query(
    `UPDATE requests
     SET title = $1, media = $2, budget_inr = $3, location = $4, status = $5
     WHERE id = $6
     RETURNING *`,
    [
      request.title,
      JSON.stringify(request.media),
      request.budgetINR,
      JSON.stringify(request.location),
      request.status,
      requestId,
    ]
  );

  return mapRequestRow(updateRes.rows[0]);
}
