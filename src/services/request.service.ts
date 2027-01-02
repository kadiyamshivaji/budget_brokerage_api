import { v4 as uuidv4 } from 'uuid';
import { supabase, raiseIfError } from '../config/db';
import { mapRequestRow, mapBidRow, USER_SELECT, mapUserWithBidderRow, attachBidderProfiles } from '../data/store';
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
 * List all job requests with optional filters from Supabase.
 */
export async function listRequests(filters?: { category?: string; status?: string; pincode?: string; requestorId?: string }) {
  let query = supabase.from('requests').select('*');

  if (filters?.category) {
    query = query.ilike('category', filters.category);
  }
  if (filters?.status) {
    query = query.eq('status', filters.status);
  }
  if (filters?.pincode) {
    query = query.eq('location->>pincode', filters.pincode);
  }
  if (filters?.requestorId) {
    query = query.eq('requestor_id', filters.requestorId);
  }

  const { data, error } = await query.order('created_at', { ascending: false });
  raiseIfError(error);
  return (data || []).map(mapRequestRow);
}

/**
 * Get a single request by ID from Supabase, including its bids.
 */
export async function getRequestById(requestId: string) {
  const { data: reqData, error: reqErr } = await supabase
    .from('requests')
    .select('*')
    .eq('id', requestId)
    .limit(1);
  raiseIfError(reqErr);

  if (!reqData || reqData.length === 0) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  const request = mapRequestRow(reqData[0]);

  const { data: bidData, error: bidErr } = await supabase
    .from('bids')
    .select('*')
    .eq('request_id', requestId)
    .order('created_at', { ascending: false });
  raiseIfError(bidErr);

  const bids = (bidData || []).map(mapBidRow);

  return { ...request, bids };
}

/**
 * Create a new job request in Supabase.
 */
export async function createRequest(requestorId: string, input: CreateRequestInput): Promise<JobRequest> {
  const { data: userData, error: userErr } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('id', requestorId)
    .limit(1);
  raiseIfError(userErr);

  if (!userData || userData.length === 0) {
    throw { statusCode: 404, message: 'Requestor not found' };
  }

  const requestor = mapUserWithBidderRow((await attachBidderProfiles(userData))[0]);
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

  const { data: insertData, error: insertErr } = await supabase
    .from('requests')
    .insert({
      id: requestId,
      requestor_id: requestorId,
      requestor_name: `${requestor.firstName} ${requestor.lastName}`,
      requestor_phone: requestor.phoneNumber,
      category: input.category,
      title: input.title,
      media,
      budget_inr: input.budgetINR,
      location,
      status: 'open',
      created_at: createdAt,
    })
    .select('*');
  raiseIfError(insertErr, 'Failed to create request');

  if (!insertData || insertData.length === 0) {
    throw { statusCode: 500, message: 'Failed to create request' };
  }

  return mapRequestRow(insertData[0]);
}

/**
 * Update a job request in Supabase (only by owner).
 */
export async function updateRequest(requestId: string, requestorId: string, updates: Partial<CreateRequestInput> & { status?: string }) {
  const { data: reqData, error: reqErr } = await supabase
    .from('requests')
    .select('*')
    .eq('id', requestId)
    .limit(1);
  raiseIfError(reqErr);

  if (!reqData || reqData.length === 0) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  const request = mapRequestRow(reqData[0]);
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

  const { data: updateData, error: updateErr } = await supabase
    .from('requests')
    .update({
      title: request.title,
      media: request.media,
      budget_inr: request.budgetINR,
      location: request.location,
      status: request.status,
    })
    .eq('id', requestId)
    .select('*');
  raiseIfError(updateErr, 'Failed to update request');

  if (!updateData || updateData.length === 0) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  return mapRequestRow(updateData[0]);
}
