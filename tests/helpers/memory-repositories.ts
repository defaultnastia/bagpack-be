import type { AuthRepository } from '../../src/repositories/auth.repository.js';
import type { UserRepository } from '../../src/repositories/user.repository.js';
import type { User } from '../../src/types/user.js';
import type { TripRepository } from '../../src/repositories/trip.repository.js';
import type { Trip } from '../../src/types/trip.js';

export class MemoryUserRepository implements UserRepository {
  records = new Map<string, User>();

  async createIfAbsent(user: User) {
    const existing = this.records.get(user.id);
    if (existing) return existing;
    return this.create(user);
  }
  async create(user: User) {
    this.records.set(user.id, user);
    return user;
  }

  async findAll() {
    return [...this.records.values()];
  }

  async findById(id: string) {
    return this.records.get(id) ?? null;
  }

  async update(id: string, data: Partial<User>) {
    const user = { ...this.records.get(id)!, ...data };
    this.records.set(id, user);
    return user;
  }

  async delete(id: string) {
    this.records.delete(id);
  }
}

export class MemoryAuthRepository implements AuthRepository {
  records = new Map<string, string>();
  private nextId = 1;

  async createUser(email: string, _password: string) {
    const uid = `user-${this.nextId++}`;
    this.records.set(uid, email);
    return { uid };
  }

  async updateEmail(id: string, email: string) {
    this.records.set(id, email);
  }

  async deleteUser(id: string) {
    this.records.delete(id);
  }
}

export class MemoryTripRepository implements TripRepository {
  records = new Map<string, Trip>();
  private nextId = 1;

  async create(trip: Omit<Trip, 'id'>) {
    const created = {
      ...trip,
      id: `trip-${String(this.nextId++).padStart(3, '0')}`,
    };
    this.records.set(created.id, created);
    return created;
  }

  async findById(id: string) {
    return this.records.get(id) ?? null;
  }

  async findByUserId(userId: string) {
    return [...this.records.values()].filter((trip) => trip.userId === userId);
  }

  async findPublicPage(limit: number, afterId?: string) {
    return [...this.records.values()]
      .filter((trip) => !trip.isPrivate && (!afterId || trip.id > afterId))
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, limit);
  }

  async update(id: string, data: Partial<Trip>) {
    const updated = { ...this.records.get(id)!, ...data };
    this.records.set(id, updated);
    return updated;
  }

  async delete(id: string) {
    this.records.delete(id);
  }

  async deleteByUserId(userId: string) {
    for (const [id, trip] of this.records) {
      if (trip.userId === userId) this.records.delete(id);
    }
  }
}
