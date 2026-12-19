import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ApiError } from './errorHandler.js';

export interface AuthPayload {
  userId: string;
  email: string;
  role: 'admin' | 'staff';
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next(new ApiError(401, 'Yêu cầu đăng nhập (thiếu Bearer token)'));
    return;
  }

  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    req.user = decoded;
    next();
  } catch {
    next(new ApiError(401, 'Token không hợp lệ hoặc đã hết hạn'));
  }
}

export function requireAdmin(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    next(new ApiError(403, 'Chỉ quản trị viên mới có quyền thực hiện thao tác này'));
    return;
  }
  next();
}
