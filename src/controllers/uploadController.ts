import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ApiError } from '../middlewares/errorHandler.js';

export const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const DISHES_UPLOAD_DIR = path.join(UPLOADS_ROOT, 'dishes');

fs.mkdirSync(DISHES_UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(DISHES_UPLOAD_DIR, { recursive: true });
    cb(null, DISHES_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = /^\.(jpe?g|png|webp|gif)$/.test(ext) ? ext : '.jpg';
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    cb(null, `dish-${unique}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new ApiError(400, 'Chỉ hỗ trợ file ảnh định dạng JPG, PNG, WEBP hoặc GIF'));
    }
  },
});

export const uploadDishImageMiddleware = upload.single('image');

export function handleUploadDishImage(req: Request, res: Response, next: NextFunction): void {
  try {
    if (!req.file) {
      throw new ApiError(400, 'Vui lòng chọn file ảnh để tải lên');
    }

    const host = req.get('host');
    const relativePath = `/uploads/dishes/${req.file.filename}`;
    const fullUrl = host ? `${req.protocol}://${host}${relativePath}` : relativePath;

    res.status(201).json({
      success: true,
      data: {
        url: fullUrl,
        path: relativePath,
        filename: req.file.filename,
        size: req.file.size,
      },
    });
  } catch (err) {
    next(err);
  }
}
