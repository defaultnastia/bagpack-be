import type { AuthRepository } from '../../src/repositories/auth.repository.js';
import type { UserRepository } from '../../src/repositories/user.repository.js';
import type { User } from '../../src/types/user.js';

export class MemoryUserRepository implements UserRepository {
  records = new Map<string, User>();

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
