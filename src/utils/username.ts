import { AppError } from '../errors/app-error.js';

const usernamePattern = /^[a-zA-Z0-9._-]{3,30}$/;

export function normalizeUsername(value: string): string {
  const username = value.trim().toLowerCase();
  if (!usernamePattern.test(username)) {
    throw new AppError(
      400,
      'Username must be 3–30 characters using letters, numbers, dots, underscores, or hyphens',
    );
  }
  return username;
}

export function usernameAuthEmail(username: string): string {
  return `${normalizeUsername(username)}@accounts.bagpack.invalid`;
}

export function usernameFromAuthEmail(email: string): string | null {
  const suffix = '@accounts.bagpack.invalid';
  if (!email.toLowerCase().endsWith(suffix)) return null;
  return normalizeUsername(email.slice(0, -suffix.length));
}
