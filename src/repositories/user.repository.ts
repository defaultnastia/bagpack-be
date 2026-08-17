import type { Firestore } from 'firebase-admin/firestore';
import type { User } from '../types/user.js';
export interface UserRepository {
  create(user: User): Promise<User>;
  findAll(): Promise<User[]>;
  findById(id: string): Promise<User | null>;
  update(id: string, data: Partial<User>): Promise<User>;
  delete(id: string): Promise<void>;
}
export class FirestoreUserRepository implements UserRepository {
  private readonly collection;
  constructor(db: Firestore) {
    this.collection = db.collection('users');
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
