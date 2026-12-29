import type { AuthenticatedUser } from '../types/auth.js';
import { AppError } from '../errors/app-error.js';
import type { AuthRepository } from '../repositories/auth.repository.js';
import type { UserRepository } from '../repositories/user.repository.js';
import type { TripRepository } from '../repositories/trip.repository.js';
import type { CreateUserInput, UpdateUserInput, User } from '../types/user.js';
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
    const now = new Date().toISOString();
    return this.users.createIfAbsent({
      id: identity.uid,
      email: identity.email,
      username: identity.name || identity.email.split('@')[0],
      createdAt: now,
      updatedAt: now,
    });
  }
  async create(input: CreateUserInput): Promise<User> {
    const authUser = await this.auth.createUser(input.email, input.password);
    const now = new Date().toISOString();
    const user = {
      id: authUser.uid,
      username: input.username,
      email: input.email,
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
  async findById(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new AppError(404, 'User not found');
    return user;
  }
  async update(id: string, input: UpdateUserInput) {
    const existing = await this.findById(id);
    if (input.email && input.email !== existing.email)
      await this.auth.updateEmail(id, input.email);
    try {
      return await this.users.update(id, {
        ...input,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      if (input.email && input.email !== existing.email)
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
