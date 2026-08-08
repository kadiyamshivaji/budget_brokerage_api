import { v4 as uuidv4 } from 'uuid';
import { db } from '../data/store';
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
 * List all job requests with optional filters.
 */
export function listRequests(filters?: { category?: string; status?: string; pincode?: string; requestorId?: string }) {
  let requests = db.requests;

  if (filters?.category) {
    requests = requests.filter((r) => r.category.toLowerCase() === filters.category!.toLowerCase());
  }
  if (filters?.status) {
    requests = requests.filter((r) => r.status === filters.status);
  }
  if (filters?.pincode) {
    requests = requests.filter((r) => r.location.pincode === filters.pincode);
  }
  if (filters?.requestorId) {
    requests = requests.filter((r) => r.requestorId === filters.requestorId);
  }

  return requests;
}

/**
 * Get a single request by ID, including its bids.
 */
export function getRequestById(requestId: string) {
  const request = db.requests.find((r) => r.id === requestId);
  if (!request) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  const bids = db.bids.filter((b) => b.requestId === requestId);
  return { ...request, bids };
}

/**
 * Create a new job request.
 */
export function createRequest(requestorId: string, input: CreateRequestInput): JobRequest {
  const requestor = db.users.find((u) => u.id === requestorId);
  if (!requestor) {
    throw { statusCode: 404, message: 'Requestor not found' };
  }

  const newRequest: JobRequest = {
    id: `req-${uuidv4().slice(0, 8)}`,
    requestorId,
    requestorName: `${requestor.firstName} ${requestor.lastName}`,
    requestorPhone: requestor.phoneNumber,
    category: input.category,
    title: input.title,
    media: {
      textDescription: input.textDescription,
      photoUrls: input.photoUrls || [],
      audioUrl: input.audioUrl,
      videoUrl: input.videoUrl,
      hasAudioRecording: input.hasAudioRecording || false,
      hasVideoRecording: input.hasVideoRecording || false,
    },
    budgetINR: input.budgetINR,
    location: {
      address: input.address,
      city: input.city,
      pincode: input.pincode,
    },
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  db.requests.unshift(newRequest);
  return newRequest;
}

/**
 * Update a job request (only by owner).
 */
export function updateRequest(requestId: string, requestorId: string, updates: Partial<CreateRequestInput> & { status?: string }) {
  const index = db.requests.findIndex((r) => r.id === requestId);
  if (index === -1) {
    throw { statusCode: 404, message: 'Request not found' };
  }

  const request = db.requests[index];
  if (request.requestorId !== requestorId) {
    throw { statusCode: 403, message: 'You can only update your own requests' };
  }

  // Apply updates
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

  db.requests[index] = request;
  return request;
}
