import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { MenuCategory } from '../models/MenuCategory.js';
import { MenuItem } from '../models/MenuItem.js';
import { ApiError } from '../middlewares/errorHandler.js';

const modifierOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  priceDelta: z.number().default(0),
});

const modifierGroupSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  required: z.boolean().optional(),
  multiSelect: z.boolean().optional(),
  options: z.array(modifierOptionSchema).min(1),
});

const createMenuItemSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  name: z.string().min(1),
  enName: z.string().min(1),
  jpName: z.string().min(1),
  category: z.enum(['sashimi', 'sushi', 'japa-bowl', 'wagyu-bbq', 'hotpot', 'appetizers', 'drinks']),
  price: z.number().min(0),
  image: z.string().min(1),
  shortDesc: z.string().min(1),
  story: z.string().default(''),
  portion: z.string().default(''),
  prepTime: z.string().default('10 phút'),
  tags: z.array(z.enum(['chef', 'bestseller', 'premium', 'spicy', 'vegetarian', 'gf'])).default([]),
  allergens: z.array(z.string()).default([]),
  modifiers: z.array(modifierGroupSchema).optional(),
  isAvailable: z.boolean().default(true),
  sortOrder: z.number().default(999),
});

const updateMenuItemSchema = createMenuItemSchema.partial().omit({ id: true });

export async function getCategories(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const categories = await MenuCategory.find({ isActive: true }).sort({ sortOrder: 1 });
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
}

export async function getMenuItems(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { category, tag, search, includeUnavailable } = req.query;
    const filter: Record<string, unknown> = {};

    if (includeUnavailable !== 'true') {
      filter.isAvailable = true;
    }
    if (typeof category === 'string' && category && category !== 'all') {
      filter.category = category;
    }
    if (typeof tag === 'string' && tag && tag !== 'all') {
      filter.tags = tag;
    }
    if (typeof search === 'string' && search.trim()) {
      const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { code: regex },
        { name: regex },
        { enName: regex },
        { jpName: regex },
        { shortDesc: regex },
        { story: regex },
      ];
    }

    const items = await MenuItem.find(filter).sort({ sortOrder: 1, code: 1 });
    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
}

export async function getMenuItemById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const item = await MenuItem.findOne({ id: req.params.id });
    if (!item) {
      throw new ApiError(404, 'Không tìm thấy món ăn');
    }
    res.json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
}

export async function createMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payload = createMenuItemSchema.parse(req.body);
    const created = await MenuItem.create(payload);
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

export async function updateMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payload = updateMenuItemSchema.parse(req.body);
    const updated = await MenuItem.findOneAndUpdate(
      { id: req.params.id },
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!updated) {
      throw new ApiError(404, 'Không tìm thấy món ăn để cập nhật');
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteMenuItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await MenuItem.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      throw new ApiError(404, 'Không tìm thấy món ăn để xóa');
    }
    res.json({ success: true, message: 'Đã xóa món ăn', data: deleted });
  } catch (err) {
    next(err);
  }
}
