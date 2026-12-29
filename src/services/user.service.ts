import { randomBytes } from 'node:crypto';
import type { AuthenticatedUser } from '../types/auth.js';
import { AppError } from '../errors/app-error.js';
import type { AuthRepository } from '../repositories/auth.repository.js';
import type { UserRepository } from '../repositories/user.repository.js';
import type { TripRepository } from '../repositories/trip.repository.js';
import type {
  AdminUser,
  CreateUserInput,
  UpdateUserInput,
  User,
} from '../types/user.js';
import {
  normalizeUsername,
  usernameAuthEmail,
  usernameFromAuthEmail,
} from '../utils/username.js';
export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly auth: AuthRepository,
    private readonly trips: Pick<TripRepository, 'deleteByUserId'>,
  ) {}
  async initialize(identity: AuthenticatedUser): Promise<User> {
    const existing = await this.users.findById(identity.uid);
    if (existing) return existing;
    if (!identity.email)
      throw new AppError(400, 'An email is required to initialize a profile');
    const usernameIdentity = usernameFromAuthEmail(identity.email);
    const now = new Date().toISOString();
    return this.users.createIfAbsent({
      id: identity.uid,
      ...(usernameIdentity ? {} : { email: identity.email }),
      username:
        usernameIdentity || identity.name || identity.email.split('@')[0],
      authType: usernameIdentity ? 'username' : 'google',
      createdAt: now,
      updatedAt: now,
    });
  }
  async create(input: CreateUserInput): Promise<User> {
    const username = normalizeUsername(input.username);
    const authUser = await this.auth.createUser(
      usernameAuthEmail(username),
      input.password,
    );
    const now = new Date().toISOString();
    const user = {
      id: authUser.uid,
      username,
      authType: 'username' as const,
      createdAt: now,
      updatedAt: now,
    };
    try {
      return await this.users.create(user);
    } catch (error) {
      await this.auth.deleteUser(authUser.uid).catch(() => undefined);
      throw error;
    }
  }
  findAll() {
    return this.users.findAll();
  }
  async listForAdmin(): Promise<AdminUser[]> {
    const users = await this.users.findAll();
    return users.map((user) => ({
      id: user.id,
      username: user.username,
      createdAt: user.createdAt,
      authType: user.authType ?? 'google',
    }));
  }
  async deleteByUsername(username: string) {
    const uid = await this.users.findUsernameOwner(username);
    if (!uid) throw new AppError(404, 'Username account not found');
    await this.delete(uid);
  }
  async deleteForAdmin(id: string, adminUid: string) {
    if (id === adminUid)
      throw new AppError(400, 'Admins cannot delete their own active account');
    await this.findById(id);
    await this.delete(id);
  }
  async setTemporaryPassword(username: string): Promise<string> {
    const uid = await this.users.findUsernameOwner(username);
    if (!uid) throw new AppError(404, 'Username account not found');
    const password = `Bp-${randomBytes(24).toString('base64url')}`;
    await this.auth.updatePassword(uid, password);
    return password;
  }
  async findById(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(404, 'User not found');
    return user;
  }
  async update(id: string, input: UpdateUserInput) {
    const existing = await this.findById(id);
    if (
      existing.authType === 'username' &&
      input.username &&
      input.username !== existing.username
    )
      throw new AppError(
        400,
        'Username accounts cannot change their username yet',
      );
    if (existing.authType === 'username' && input.email)
      throw new AppError(400, 'Username accounts do not use email addresses');
    if (input.email && input.email !== existing.email)
      await this.auth.updateEmail(id, input.email);
    try {
      return await this.users.update(id, {
        ...input,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      if (input.email && existing.email && input.email !== existing.email)
        await this.auth.updateEmail(id, existing.email).catch(() => undefined);
      throw error;
    }
  }
  async delete(id: string) {
    await this.trips.deleteByUserId(id);
    await this.users.delete(id);
    await this.auth.deleteUser(id);
  }
}
