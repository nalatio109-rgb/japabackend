import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { PromoCode, type IPromoCode } from '../models/PromoCode.js';
import { ApiError } from '../middlewares/errorHandler.js';

const validatePromoSchema = z.object({
  code: z.string().min(1, 'Vui lòng nhập mã giảm giá'),
  subtotal: z.number().min(0),
});

const createPromoSchema = z.object({
  code: z.string().min(2).max(32),
  label: z.string().min(1),
  type: z.enum(['percent', 'fixed']),
  value: z.number().positive(),
  minOrder: z.number().min(0).default(0),
  maxDiscount: z.number().positive().optional(),
  isActive: z.boolean().default(true),
  expiresAt: z.string().datetime().optional(),
  usageLimit: z.number().int().positive().optional(),
});

export function calculatePromoDiscount(promo: IPromoCode, subtotal: number): number {
  if (!promo.isActive) return 0;
  if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) return 0;
  if (promo.usageLimit && promo.usedCount >= promo.usageLimit) return 0;
  if (subtotal < promo.minOrder) return 0;

  let discount =
    promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : promo.value;
  if (promo.maxDiscount && discount > promo.maxDiscount) {
    discount = promo.maxDiscount;
  }
  return Math.min(discount, subtotal);
}

export async function getActivePromos(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const now = new Date();
    const promos = await PromoCode.find({
      isActive: true,
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
    }).sort({ minOrder: 1 });

    res.json({ success: true, data: promos });
  } catch (err) {
    next(err);
  }
}

export async function validatePromo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { code, subtotal } = validatePromoSchema.parse(req.body);
    const clean = code.trim().toUpperCase();
    const promo = await PromoCode.findOne({ code: clean, isActive: true });

    if (!promo) {
      throw new ApiError(404, 'Mã ưu đãi không hợp lệ hoặc đã ngừng áp dụng.');
    }
    if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) {
      throw new ApiError(400, `Mã ${clean} đã hết hạn.`);
    }
    if (promo.usageLimit && promo.usedCount >= promo.usageLimit) {
      throw new ApiError(400, `Mã ${clean} đã hết lượt sử dụng.`);
    }
    if (subtotal < promo.minOrder) {
      const formatted = new Intl.NumberFormat('vi-VN').format(promo.minOrder) + '₫';
      throw new ApiError(400, `Mã ${clean} áp dụng cho đơn từ ${formatted}.`);
    }

    const discount = calculatePromoDiscount(promo, subtotal);
    res.json({
      success: true,
      data: {
        valid: true,
        promo: promo.toJSON(),
        discount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createPromo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payload = createPromoSchema.parse(req.body);
    const promo = await PromoCode.create({
      ...payload,
      code: payload.code.trim().toUpperCase(),
      expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : undefined,
    });
    res.status(201).json({ success: true, data: promo });
  } catch (err) {
    next(err);
  }
}

export async function deletePromo(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const code = String(req.params.code).trim().toUpperCase();
    const deleted = await PromoCode.findOneAndDelete({ code });
    if (!deleted) {
      throw new ApiError(404, 'Không tìm thấy mã ưu đãi');
    }
    res.json({ success: true, message: 'Đã xóa mã ưu đãi' });
  } catch (err) {
    next(err);
  }
}
