import type { Firestore } from 'firebase-admin/firestore';
import type { User } from '../types/user.js';
export interface UserRepository {
  createIfAbsent(user: User): Promise<User>;
  create(user: User): Promise<User>;
  findAll(): Promise<User[]>;
  findById(id: string): Promise<User | null>;
  update(id: string, data: Partial<User>): Promise<User>;
  delete(id: string): Promise<void>;
}
export class FirestoreUserRepository implements UserRepository {
  private readonly collection;
  constructor(private readonly db: Firestore) {
    this.collection = db.collection('users');
  }
  async createIfAbsent(user: User): Promise<User> {
    const ref = this.collection.doc(user.id);
    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) return existing.data() as User;
      transaction.create(ref, user);
      return user;
    });
  }
  async create(user: User) {
    await this.collection.doc(user.id).set(user);
    return user;
  }
  async findAll() {
    const snapshot = await this.collection.orderBy('createdAt', 'desc').get();
    return snapshot.docs.map((document) => document.data() as User);
  }
  async findById(id: string) {
    const document = await this.collection.doc(id).get();
    return document.exists ? (document.data() as User) : null;
  }
  async update(id: string, data: Partial<User>) {
    await this.collection.doc(id).update(data);
    const user = await this.findById(id);
    if (!user) throw new Error('Updated user could not be read');
    return user;
  }
  async delete(id: string) {
    await this.collection.doc(id).delete();
  }
}
