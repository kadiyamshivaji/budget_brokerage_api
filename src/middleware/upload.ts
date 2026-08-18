import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

/**
 * Configure Multer Storage to save uploaded files into public/uploads/{userId}/
 */
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    // Extract userId from authenticated token, registration, body, or fallback
    let userId = (req as any).user?.userId || (req as any).registrationUserId;

    if (!userId) {
      if (req.body.id) {
        userId = req.body.id;
      } else if (req.body.userData) {
        try {
          const parsed = typeof req.body.userData === 'string' ? JSON.parse(req.body.userData) : req.body.userData;
          userId = parsed.id || parsed.username;
        } catch {
          // ignore parsing error
        }
      }
    }

    if (!userId) {
      userId = `user-${uuidv4().slice(0, 8)}`;
    }

    // Attach registrationUserId to request object so controllers can access it
    (req as any).registrationUserId = userId;

    // Build public uploads directory path: public/uploads/{userId}/
    const uploadPath = path.join(__dirname, '..', '..', 'public', 'uploads', userId);
    
    // Create folder synchronously if it does not exist
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }

    cb(null, uploadPath);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const basename = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const timestamp = Date.now();
    cb(null, `${file.fieldname}_${basename}_${timestamp}${ext}`);
  },
});

const fileFilter = (_req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedExts = /\.(jpg|jpeg|png|gif|webp|svg|mp4|webm|mov|avi|mkv|m4v|mp3|wav|ogg)$/i;
  if (file.originalname.match(allowedExts)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only images, videos, and audio files are allowed.'));
  }
};

export const registrationUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB file limit
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'aadhaar', maxCount: 1 },
  { name: 'selfie', maxCount: 1 },
  { name: 'license', maxCount: 1 },
  { name: 'workPhotos', maxCount: 10 },
  { name: 'workVideos', maxCount: 5 },
]);

export const mediaUpload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB file limit
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'aadhaar', maxCount: 1 },
  { name: 'selfie', maxCount: 1 },
  { name: 'license', maxCount: 1 },
  { name: 'workPhotos', maxCount: 10 },
  { name: 'workVideos', maxCount: 5 },
  { name: 'requestPhotos', maxCount: 10 },
  { name: 'requestVideo', maxCount: 1 },
  { name: 'media', maxCount: 10 },
  { name: 'video', maxCount: 5 },
  { name: 'image', maxCount: 10 },
]);

