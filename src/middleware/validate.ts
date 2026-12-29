import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error.js';
import type { CreateUserInput, UpdateUserInput } from '../types/user.js';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const nonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
export function validateCreateUser(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
    return next(new AppError(400, 'Request body must be an object'));
  const { username, email, password } = req.body as Partial<CreateUserInput>;
  const errors: string[] = [];
  if (!nonEmptyString(username)) errors.push('username is required');
  if (!nonEmptyString(email) || !emailPattern.test(email))
    errors.push('email must be valid');
  if (!nonEmptyString(password) || password.length < 6)
    errors.push('password must be at least 6 characters');
  if (errors.length)
    return next(new AppError(400, 'Validation failed', errors));
  const validUsername = username as string;
  const validEmail = email as string;
  req.body = {
    username: validUsername.trim(),
    email: validEmail.toLowerCase(),
    password,
  };
  next();
}
export function validateUpdateUser(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))
    return next(new AppError(400, 'Request body must be an object'));
  const { username, email } = req.body as UpdateUserInput;
  const errors: string[] = [];
  if (username === undefined && email === undefined)
    errors.push('username or email is required');
  if (username !== undefined && !nonEmptyString(username))
    errors.push('username must be a non-empty string');
  if (
    email !== undefined &&
    (!nonEmptyString(email) || !emailPattern.test(email))
  )
    errors.push('email must be valid');
  if (errors.length)
    return next(new AppError(400, 'Validation failed', errors));
  req.body = {
    ...(username !== undefined && { username: username.trim() }),
    ...(email !== undefined && { email: email.toLowerCase() }),
  };
  next();
}
