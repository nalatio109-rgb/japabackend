import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { Reservation } from '../models/Reservation.js';
import { ApiError } from '../middlewares/errorHandler.js';
import { sendReservationEmail } from '../services/mailService.js';

const LUNCH_TIMES = ['10:30', '11:30', '12:00', '12:30', '13:30'];
const DINNER_TIMES = ['17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
const MAX_TABLES_PER_SLOT = 8;

const createReservationSchema = z.object({
  guests: z.number().int().min(1).max(30),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không đúng định dạng YYYY-MM-DD'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Giờ không đúng định dạng HH:mm'),
  seating: z.enum(['sushi-counter', 'main-hall', 'moon-vip']),
  experience: z.enum(['alacarte', 'bbq-party', 'japa-night']),
  customerName: z.string().trim().min(1, 'Vui lòng nhập họ và tên'),
  phone: z.string().trim().min(8, 'Số điện thoại không hợp lệ').max(20),
  email: z.string().trim().email('Email không hợp lệ').or(z.literal('')).default(''),
  occasion: z.string().trim().default('Bữa tối cùng gia đình / bạn bè'),
  specialRequest: z.string().trim().max(500).default(''),
});

const updateReservationStatusSchema = z.object({
  status: z.enum(['confirmed', 'seated', 'completed', 'cancelled']),
});

async function generateUniqueReservationId(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const candidate = `RES-${Math.floor(1000 + Math.random() * 9000)}`;
    const exists = await Reservation.exists({ id: candidate });
    if (!exists) return candidate;
  }
  return `RES-${Date.now().toString().slice(-6)}`;
}

export async function getTimeSlots(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const date =
      typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : new Date().toISOString().split('T')[0];

    const bookings = await Reservation.aggregate<{ _id: string; count: number }>([
      { $match: { date, status: { $in: ['confirmed', 'seated'] } } },
      { $group: { _id: '$time', count: { $sum: 1 } } },
    ]);

    const countMap = new Map(bookings.map((b) => [b._id, b.count]));

    const mapSlot = (time: string) => {
      const booked = countMap.get(time) ?? 0;
      const remaining = Math.max(0, MAX_TABLES_PER_SLOT - booked);
      const status =
        remaining === 0 ? 'full' : remaining <= 2 ? 'limited' : 'available';
      return { time, status, remaining };
    };

    res.json({
      success: true,
      data: {
        date,
        lunch: LUNCH_TIMES.map(mapSlot),
        dinner: DINNER_TIMES.map(mapSlot),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createReservation(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const payload = createReservationSchema.parse(req.body);

    const activeCount = await Reservation.countDocuments({
      date: payload.date,
      time: payload.time,
      status: { $in: ['confirmed', 'seated'] },
    });

    if (activeCount >= MAX_TABLES_PER_SLOT) {
      throw new ApiError(
        409,
        `Khung giờ ${payload.time} ngày ${payload.date} đã hết bàn. Vui lòng chọn khung giờ khác.`
      );
    }

    const id = await generateUniqueReservationId();
    const reservation = await Reservation.create({
      id,
      ...payload,
      status: 'confirmed',
    });

    void sendReservationEmail(reservation).catch((mailErr) => {
      console.error(`❌ Gửi mail đặt bàn #${reservation.id} thất bại:`, mailErr);
    });

    res.status(201).json({ success: true, data: reservation });
  } catch (err) {
    next(err);
  }
}

export async function listReservations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { phone, ids, date, status, limit = '50' } = req.query;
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
    if (typeof date === 'string' && date.trim()) {
      filter.date = date.trim();
    }
    if (typeof status === 'string' && status.trim()) {
      filter.status = status.trim();
    }

    const maxLimit = Math.min(100, Math.max(1, Number(limit) || 50));
    const reservations = await Reservation.find(filter).sort({ createdAt: -1 }).limit(maxLimit);

    res.json({ success: true, count: reservations.length, data: reservations });
  } catch (err) {
    next(err);
  }
}

export async function getReservationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const reservation = await Reservation.findOne({ id: req.params.id });
    if (!reservation) {
      throw new ApiError(404, 'Không tìm thấy lịch đặt bàn');
    }
    res.json({ success: true, data: reservation });
  } catch (err) {
    next(err);
  }
}

export async function updateReservationStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { status } = updateReservationStatusSchema.parse(req.body);
    const updated = await Reservation.findOneAndUpdate(
      { id: req.params.id },
      { $set: { status } },
      { new: true }
    );
    if (!updated) {
      throw new ApiError(404, 'Không tìm thấy lịch đặt bàn');
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}
