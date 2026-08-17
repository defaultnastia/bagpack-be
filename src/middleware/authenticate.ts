import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error.js';
import type { VerifyIdToken } from '../types/auth.js';
export function authenticate(verifyIdToken: VerifyIdToken) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> => {
    const [scheme, token] = req.header('authorization')?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token)
      return next(new AppError(401, 'Missing or invalid bearer token'));
    try {
      req.authUser = await verifyIdToken(token);
      next();
    } catch {
      next(new AppError(401, 'Invalid or expired Firebase ID token'));
    }
  };
}
