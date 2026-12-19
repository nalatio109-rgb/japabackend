import type { NextFunction, Request, Response } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AdminUser } from '../models/AdminUser.js';
import { ApiError } from '../middlewares/errorHandler.js';
import type { AuthenticatedRequest } from '../middlewares/auth.js';

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await AdminUser.findOne({ email: email.toLowerCase() });
    if (!user || !(await user.comparePassword(password))) {
      throw new ApiError(401, 'Email hoặc mật khẩu không chính xác');
    }

    const token = jwt.sign(
      { userId: String(user._id), email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'] }
    );

    res.json({
      success: true,
      data: {
        token,
        user: user.toJSON(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new ApiError(401, 'Chưa đăng nhập');
    }
    const user = await AdminUser.findById(req.user.userId);
    if (!user) {
      throw new ApiError(404, 'Không tìm thấy tài khoản');
    }
    res.json({ success: true, data: user.toJSON() });
  } catch (err) {
    next(err);
  }
}
