import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';
export const notFound: RequestHandler = (_req, _res, next) =>
  next(new AppError(404, 'Route not found'));
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (
    error instanceof SyntaxError &&
    'status' in error &&
    error.status === 400
  ) {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String(error.code)
      : '';
  if (code === 'auth/email-already-exists') {
    res.status(409).json({ error: 'Email is already in use' });
    return;
  }
  if (code === 'auth/user-not-found') {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
};
