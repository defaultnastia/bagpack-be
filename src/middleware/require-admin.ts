import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error.js';

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.authUser?.admin)
    return next(new AppError(403, 'Admin access required'));
  next();
}
