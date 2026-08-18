import { Request, Response } from 'express';
import { registerUser, loginUser, refreshAccessToken, getUserProfile } from '../services/auth.service';
import { sendSuccess, sendCreated, sendError, sendUnauthorized } from '../utils/apiResponse';

/**
 * POST /api/auth/register
 * Supports both JSON body and Multipart FormData with file uploads.
 * Uploaded files are stored in public/uploads/{userId}/ and saved into DB.
 */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    let payload = req.body;

    // Handle FormData where JSON payload is passed under `userData` field
    if (req.body.userData) {
      try {
        payload = typeof req.body.userData === 'string' ? JSON.parse(req.body.userData) : req.body.userData;
      } catch {
        payload = req.body;
      }
    }

    const userId = (req as any).registrationUserId || payload.id;
    if (userId) {
      payload.id = userId;
    }

    // Process uploaded files if present
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    if (files && userId) {
      if (!payload.bidderProfile) {
        payload.bidderProfile = {};
      }

      // 1. Profile Photo
      if (files['photo'] && files['photo'][0]) {
        payload.bidderProfile.photoUrl = `/uploads/${userId}/${files['photo'][0].filename}`;
      }

      // 2. Aadhaar Card Document
      if (files['aadhaar'] && files['aadhaar'][0]) {
        payload.bidderProfile.aadhaarCardUrl = `/uploads/${userId}/${files['aadhaar'][0].filename}`;
      }

      // 3. Selfie Document
      if (files['selfie'] && files['selfie'][0]) {
        payload.bidderProfile.selfieUrl = `/uploads/${userId}/${files['selfie'][0].filename}`;
      }

      // 4. Driving License / Trade Cert
      if (files['license'] && files['license'][0]) {
        payload.bidderProfile.drivingLicenseUrl = `/uploads/${userId}/${files['license'][0].filename}`;
      }

      // 5. Work Photos Portfolio (Multiple Files)
      if (files['workPhotos'] && files['workPhotos'].length > 0) {
        payload.bidderProfile.workPhotosUrl = files['workPhotos'].map(
          (f) => `/uploads/${userId}/${f.filename}`
        );
      }

      // 6. Work Videos (Multiple Files)
      if (files['workVideos'] && files['workVideos'].length > 0) {
        payload.bidderProfile.workVideoUrl = files['workVideos']
          .map((f) => `/uploads/${userId}/${f.filename}`)
          .join(', ');
      }
    }

    const result = await registerUser(payload);
    sendCreated(res, result, 'User registered successfully with uploaded files');
  } catch (error: any) {
    sendError(res, error.message || 'Registration failed', error.statusCode || 500);
  }
}

/**
 * POST /api/auth/login
 */
export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { username, password } = req.body;
    const result = await loginUser(username, password);
    sendSuccess(res, result, 'Login successful');
  } catch (error: any) {
    sendError(res, error.message || 'Login failed', error.statusCode || 500);
  }
}

/**
 * POST /api/auth/refresh
 */
export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const { refreshToken } = req.body;
    const result = await refreshAccessToken(refreshToken);
    sendSuccess(res, result, 'Token refreshed successfully');
  } catch (error: any) {
    sendUnauthorized(res, 'Invalid or expired refresh token');
  }
}

/**
 * GET /api/auth/me
 */
export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    const user = await getUserProfile(req.user!.userId);
    sendSuccess(res, user);
  } catch (error: any) {
    sendError(res, error.message || 'Failed to get profile', error.statusCode || 500);
  }
}
