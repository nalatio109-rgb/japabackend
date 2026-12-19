import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  FREE_SHIPPING_THRESHOLD,
  STANDARD_SHIPPING_FEE,
  buildVietQrUrl,
} from '../config/restaurant.js';
import { MenuItem } from '../models/MenuItem.js';
import { Order, type IOrderItem, type OrderStatus } from '../models/Order.js';
import { PromoCode } from '../models/PromoCode.js';
import { calculatePromoDiscount } from './promoController.js';
import { ApiError } from '../middlewares/errorHandler.js';
import { sendOrderBillEmail } from '../services/mailService.js';

const selectedModifierSchema = z.object({
  groupId: z.string(),
  groupTitle: z.string(),
  optionId: z.string(),
  optionLabel: z.string(),
  priceDelta: z.number().default(0),
});

const orderItemInputSchema = z.object({
  cartItemId: z.string().optional(),
  dishId: z.string().min(1).optional(),
  dish: z
    .object({
      id: z.string().min(1),
      code: z.string().optional(),
      name: z.string().optional(),
      enName: z.string().optional(),
      jpName: z.string().optional(),
      category: z.string().optional(),
      price: z.number().optional(),
      image: z.string().optional(),
      shortDesc: z.string().optional(),
      story: z.string().optional(),
      portion: z.string().optional(),
      prepTime: z.string().optional(),
      tags: z.array(z.string()).optional(),
      allergens: z.array(z.string()).optional(),
    })
    .optional(),
  quantity: z.number().int().min(1).max(99),
  selectedModifiers: z.array(selectedModifierSchema).default([]),
  note: z.string().max(300).default(''),
});

const createOrderSchema = z.object({
  id: z.string().regex(/^JAPA-\d{4,6}$/).optional(),
  fulfillment: z.enum(['delivery', 'pickup', 'dinein']),
  customerName: z.string().trim().min(1, 'Vui lòng nhập họ và tên'),
  phone: z.string().trim().min(8, 'Số điện thoại không hợp lệ').max(20),
  address: z.string().trim().optional(),
  deliverySlot: z.string().trim().min(1).default('Giao ngay (30–45 phút)'),
  utensils: z.boolean().default(true),
  extraGingerWasabi: z.boolean().default(true),
  orderNote: z.string().max(500).default(''),
  paymentMethod: z.enum(['vietqr', 'momo', 'card', 'cod']),
  promoCode: z.string().trim().optional(),
  items: z.array(orderItemInputSchema).min(1, 'Giỏ hàng không được trống'),
});

const updateOrderStatusSchema = z.object({
  action: z.enum(['advance']).optional(),
  status: z.enum(['received', 'preparing', 'packing', 'delivering', 'completed', 'cancelled']).optional(),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
});

const ORDER_STATUS_FLOW: OrderStatus[] = [
  'received',
  'preparing',
  'packing',
  'delivering',
  'completed',
];

async function generateUniqueOrderId(preferred?: string): Promise<string> {
  if (preferred) {
    const exists = await Order.exists({ id: preferred });
    if (!exists) return preferred;
  }
  for (let i = 0; i < 10; i++) {
    const candidate = `JAPA-${Math.floor(1000 + Math.random() * 9000)}`;
    const exists = await Order.exists({ id: candidate });
    if (!exists) return candidate;
  }
  return `JAPA-${Date.now().toString().slice(-6)}`;
}

export async function createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const payload = createOrderSchema.parse(req.body);

    if (payload.fulfillment === 'delivery' && !payload.address?.trim()) {
      throw new ApiError(400, 'Vui lòng nhập địa chỉ giao hàng');
    }

    // Fetch all referenced menu items from DB to enforce trusted server-side pricing
    const dishIds = payload.items
      .map((item) => item.dishId || item.dish?.id)
      .filter((id): id is string => Boolean(id));

    const dbDishes = await MenuItem.find({ id: { $in: dishIds } });
    const dishMap = new Map(dbDishes.map((d) => [d.id, d]));

    const resolvedItems: IOrderItem[] = payload.items.map((item, idx) => {
      const targetId = item.dishId || item.dish?.id;
      const dbDish = targetId ? dishMap.get(targetId) : undefined;

      if (!dbDish && !item.dish?.name) {
        throw new ApiError(400, `Món ăn không hợp lệ tại vị trí ${idx + 1}`);
      }

      // Compute verified modifier price deltas if dish exists in DB
      const verifiedModifiers = item.selectedModifiers.map((mod) => {
        if (dbDish?.modifiers) {
          const group = dbDish.modifiers.find((g) => g.id === mod.groupId);
          const opt = group?.options.find((o) => o.id === mod.optionId);
          if (group && opt) {
            return {
              groupId: group.id,
              groupTitle: group.title,
              optionId: opt.id,
              optionLabel: opt.label,
              priceDelta: opt.priceDelta,
            };
          }
        }
        return mod;
      });

      const basePrice = dbDish ? dbDish.price : (item.dish?.price ?? 0);
      const extraPrice = verifiedModifiers.reduce((sum, m) => sum + m.priceDelta, 0);
      const unitPrice = Math.max(0, basePrice + extraPrice);

      const dishSnapshot = dbDish
        ? {
            id: dbDish.id,
            code: dbDish.code,
            name: dbDish.name,
            enName: dbDish.enName,
            jpName: dbDish.jpName,
            category: dbDish.category,
            price: dbDish.price,
            image: dbDish.image,
            shortDesc: dbDish.shortDesc,
            story: dbDish.story,
            portion: dbDish.portion,
            prepTime: dbDish.prepTime,
            tags: dbDish.tags,
            allergens: dbDish.allergens,
          }
        : {
            id: item.dish!.id,
            code: item.dish!.code ?? '',
            name: item.dish!.name!,
            enName: item.dish!.enName ?? '',
            jpName: item.dish!.jpName ?? '',
            category: item.dish!.category ?? 'appetizers',
            price: basePrice,
            image: item.dish!.image ?? '',
            shortDesc: item.dish!.shortDesc ?? '',
            story: item.dish!.story ?? '',
            portion: item.dish!.portion ?? '',
            prepTime: item.dish!.prepTime ?? '',
            tags: item.dish!.tags ?? [],
            allergens: item.dish!.allergens ?? [],
          };

      const modKey = verifiedModifiers
        .map((m) => `${m.groupId}:${m.optionId}`)
        .sort()
        .join('|');
      const cartItemId = item.cartItemId || `${dishSnapshot.id}__${modKey}__${item.note}`;

      return {
        cartItemId,
        dish: dishSnapshot,
        quantity: item.quantity,
        selectedModifiers: verifiedModifiers,
        note: item.note,
        unitPrice,
      };
    });

    const subtotal = resolvedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

    let discount = 0;
    let appliedPromoCode: string | undefined;
    if (payload.promoCode?.trim()) {
      const cleanCode = payload.promoCode.trim().toUpperCase();
      const promo = await PromoCode.findOne({ code: cleanCode, isActive: true });
      if (promo) {
        const calc = calculatePromoDiscount(promo, subtotal);
        if (calc > 0) {
          discount = calc;
          appliedPromoCode = promo.code;
          await PromoCode.updateOne({ _id: promo._id }, { $inc: { usedCount: 1 } });
        }
      }
    }

    const shippingFee =
      payload.fulfillment !== 'delivery' || subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD
        ? 0
        : STANDARD_SHIPPING_FEE;

    const total = Math.max(0, subtotal - discount + shippingFee);
    const orderId = await generateUniqueOrderId(payload.id);

    const resolvedAddress =
      payload.fulfillment === 'delivery'
        ? payload.address!.trim()
        : payload.fulfillment === 'dinein'
          ? payload.address?.trim() || 'Ăn tại bàn — JAPA 187 Đường 30/4, Đà Nẵng'
          : '187 Đường 30/4, Hải Châu, Đà Nẵng (Tự đến lấy)';

    const vietQrUrl =
      payload.paymentMethod === 'vietqr' ? buildVietQrUrl(total, orderId) : undefined;

    const order = await Order.create({
      id: orderId,
      fulfillment: payload.fulfillment,
      customerName: payload.customerName,
      phone: payload.phone,
      address: resolvedAddress,
      deliverySlot:
        payload.fulfillment === 'dinein' ? 'Phục vụ ngay tại bàn' : payload.deliverySlot,
      utensils: payload.utensils,
      extraGingerWasabi: payload.extraGingerWasabi,
      orderNote: payload.orderNote,
      paymentMethod: payload.paymentMethod,
      paymentStatus: 'unpaid',
      vietQrUrl,
      items: resolvedItems,
      subtotal,
      discount,
      promoCode: appliedPromoCode,
      shippingFee,
      total,
      status: 'preparing',
    });

    // Fire-and-forget email bill to restaurant mailbox
    void sendOrderBillEmail(order).catch((mailErr) => {
      console.error(`❌ Gửi mail bill đơn #${order.id} thất bại:`, mailErr);
    });

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}

export async function listOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { phone, ids, status, limit = '50' } = req.query;
    const filter: Record<string, unknown> = {};

    if (typeof phone === 'string' && phone.trim()) {
      filter.phone = phone.trim();
    }
    if (typeof ids === 'string' && ids.trim()) {
      const idList = ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (idList.length > 0) {
        filter.id = { $in: idList };
      }
    }
    if (typeof status === 'string' && status.trim()) {
      filter.status = status.trim();
    }

    const maxLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(maxLimit);

    res.json({ success: true, count: orders.length, data: orders });
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const order = await Order.findOne({ id: req.params.id });
    if (!order) {
      throw new ApiError(404, 'Không tìm thấy đơn hàng');
    }
    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = updateOrderStatusSchema.parse(req.body);
    const order = await Order.findOne({ id: req.params.id });
    if (!order) {
      throw new ApiError(404, 'Không tìm thấy đơn hàng');
    }

    if (payload.action === 'advance') {
      const idx = ORDER_STATUS_FLOW.indexOf(order.status);
      if (idx !== -1 && idx < ORDER_STATUS_FLOW.length - 1) {
        order.status = ORDER_STATUS_FLOW[idx + 1];
      }
    } else if (payload.status) {
      order.status = payload.status;
    }

    if (payload.paymentStatus) {
      order.paymentStatus = payload.paymentStatus;
    }

    await order.save();
    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}
