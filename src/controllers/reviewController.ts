import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { Review } from '../models/Review.js';
import { ApiError } from '../middlewares/errorHandler.js';

const createReviewSchema = z.object({
  customerName: z.string().trim().min(1, 'Vui lòng nhập tên của bạn').max(80),
  rating: z.number().int().min(1).max(5).default(5),
  visitType: z
    .string()
    .trim()
    .max(80)
    .default('Thực khách tại 187 Đường 30/4'),
  comment: z
    .string()
    .trim()
    .min(5, 'Vui lòng chia sẻ cảm nhận tối thiểu 5 ký tự')
    .max(600, 'Nội dung tối đa 600 ký tự'),
});

export async function listReviews(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const reviews = await Review.find({ isApproved: true }).sort({ createdAt: -1 }).limit(30);
    const totalCount = reviews.length;
    const averageRating =
      totalCount > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / totalCount) * 10) / 10
        : 0;

    res.json({
      success: true,
      data: {
        reviews,
        totalCount,
        averageRating,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createReview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payload = createReviewSchema.parse(req.body);
    const created = await Review.create({
      ...payload,
      isApproved: true,
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function deleteReview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await Review.findByIdAndDelete(req.params.id);
    if (!deleted) {
      throw new ApiError(404, 'Không tìm thấy đánh giá để xóa');
    }
    res.json({ success: true, message: 'Đã xóa đánh giá' });
  } catch (err) {
    next(err);
  }
}
