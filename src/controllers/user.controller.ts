import { Request, Response } from 'express';
import { listUsers, getUserById, updateUserStatus, updateUserProfile } from '../services/user.service';
import { sendSuccess, sendCreated, sendError } from '../utils/apiResponse';

/**
 * GET /api/users
 * Query params: ?status=pending&role=bidder
 */
export async function getUsers(req: Request, res: Response): Promise<void> {
  try {
    const { status, role } = req.query;
    const users = await listUsers({
      status: status as string | undefined,
      role: role as string | undefined,
    });
    sendSuccess(res, users);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * GET /api/users/:id
 */
export async function getUser(req: Request, res: Response): Promise<void> {
  try {
    const user = await getUserById(req.params.id);
    sendSuccess(res, user);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * PATCH /api/users/:id/status
 * Body: { status: 'approved' | 'pending' | 'rejected', adminNote: string }
 */
export async function updateStatus(req: Request, res: Response): Promise<void> {
  try {
    const { status, adminNote } = req.body;
    const user = await updateUserStatus(req.params.id, status, adminNote);
    sendSuccess(res, user, `User status updated to ${status}`);
  } catch (error: any) {
    sendError(res, error.message, error.statusCode || 500);
  }
}

/**
 * PATCH /api/users/profile
 * Supports updating user profile text and uploading user image/videos.
 */
export async function updateProfile(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    let payload = req.body;

    if (req.body.userData) {
      try {
        payload = typeof req.body.userData === 'string' ? JSON.parse(req.body.userData) : req.body.userData;
      } catch {
        payload = req.body;
      }
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    if (files) {
      if (!payload.bidderProfile) {
        payload.bidderProfile = {};
      }

      if (files['photo'] && files['photo'][0]) {
        payload.bidderProfile.photoUrl = `/uploads/${userId}/${files['photo'][0].filename}`;
      }
      if (files['aadhaar'] && files['aadhaar'][0]) {
        payload.bidderProfile.aadhaarCardUrl = `/uploads/${userId}/${files['aadhaar'][0].filename}`;
      }
      if (files['selfie'] && files['selfie'][0]) {
        payload.bidderProfile.selfieUrl = `/uploads/${userId}/${files['selfie'][0].filename}`;
      }
      if (files['license'] && files['license'][0]) {
        payload.bidderProfile.drivingLicenseUrl = `/uploads/${userId}/${files['license'][0].filename}`;
      }
      if (files['workPhotos'] && files['workPhotos'].length > 0) {
        payload.bidderProfile.workPhotosUrl = files['workPhotos'].map(
          (f) => `/uploads/${userId}/${f.filename}`
        );
      }
      if (files['workVideos'] && files['workVideos'].length > 0) {
        payload.bidderProfile.workVideoUrl = files['workVideos']
          .map((f) => `/uploads/${userId}/${f.filename}`)
          .join(', ');
      }
    }

    const updatedUser = await updateUserProfile(userId, payload);
    sendSuccess(res, updatedUser, 'Profile updated successfully');
  } catch (error: any) {
    sendError(res, error.message || 'Failed to update profile', error.statusCode || 500);
  }
}

/**
 * POST /api/users/upload
 * Generic media upload endpoint for uploading images and videos.
 */
export async function uploadMedia(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId || (req as any).registrationUserId || 'guest';
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;

    if (!files || Object.keys(files).length === 0) {
      sendError(res, 'No files were uploaded', 400);
      return;
    }

    const uploadedUrls: Record<string, string | string[]> = {};

    Object.keys(files).forEach((fieldname) => {
      const fileList = files[fieldname];
      if (fileList.length === 1) {
        uploadedUrls[fieldname] = `/uploads/${userId}/${fileList[0].filename}`;
      } else {
        uploadedUrls[fieldname] = fileList.map((f) => `/uploads/${userId}/${f.filename}`);
      }
    });

    sendCreated(res, { userId, files: uploadedUrls }, 'Files uploaded successfully');
  } catch (error: any) {
    sendError(res, error.message || 'Media upload failed', error.statusCode || 500);
  }
}

