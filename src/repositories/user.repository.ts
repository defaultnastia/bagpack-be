import type { Firestore } from 'firebase-admin/firestore';
import { AppError } from '../errors/app-error.js';
import { normalizeUsername } from '../utils/username.js';
import type { User } from '../types/user.js';

export const MAX_USERS = 200;

export interface UserRepository {
  createIfAbsent(user: User): Promise<User>;
  create(user: User): Promise<User>;
  findAll(): Promise<User[]>;
  findUsernameOwner(username: string): Promise<string | null>;
  findById(id: string): Promise<User | null>;
  update(id: string, data: Partial<User>): Promise<User>;
  delete(id: string): Promise<void>;
}
export class FirestoreUserRepository implements UserRepository {
  private readonly collection;
  private readonly usernames;
  private readonly counts;
  constructor(private readonly db: Firestore) {
    this.collection = db.collection('users');
    this.usernames = db.collection('usernames');
    this.counts = db.collection('metadata').doc('account-counts');
  }
  async createIfAbsent(user: User): Promise<User> {
    const ref = this.collection.doc(user.id);
    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) return existing.data() as User;
      const currentCount = await this.currentCount(transaction);
      if (currentCount >= MAX_USERS)
        throw new AppError(
          409,
          `The ${MAX_USERS}-account limit has been reached`,
        );
      const usernameRef =
        user.authType === 'username'
          ? this.usernames.doc(normalizeUsername(user.username))
          : undefined;
      const usernameSnapshot = usernameRef
        ? await transaction.get(usernameRef)
        : undefined;
      if (usernameSnapshot?.exists)
        throw new AppError(409, 'Username is already in use');
      transaction.create(ref, user);
      if (usernameRef) transaction.create(usernameRef, { uid: user.id });
      transaction.set(this.counts, { count: currentCount + 1 });
      return user;
    });
  }
  async create(user: User) {
    const ref = this.collection.doc(user.id);
    const usernameRef =
      user.authType === 'username'
        ? this.usernames.doc(normalizeUsername(user.username))
        : undefined;
    return this.db.runTransaction(async (transaction) => {
      const [existing, countSnapshot, usernameSnapshot] = await Promise.all([
        transaction.get(ref),
        transaction.get(this.counts),
        usernameRef ? transaction.get(usernameRef) : Promise.resolve(undefined),
      ]);
      if (existing.exists) throw new AppError(409, 'Account already exists');
      if (usernameSnapshot?.exists)
        throw new AppError(409, 'Username is already in use');
      const currentCount = countSnapshot.exists
        ? Number(countSnapshot.data()?.count ?? 0)
        : await this.countExistingUsers(transaction);
      if (currentCount >= MAX_USERS)
        throw new AppError(
          409,
          `The ${MAX_USERS}-account limit has been reached`,
        );
      transaction.create(ref, user);
      if (usernameRef) transaction.create(usernameRef, { uid: user.id });
      transaction.set(this.counts, { count: currentCount + 1 });
      return user;
    });
  }
  async findAll() {
    const snapshot = await this.collection
      .orderBy('createdAt', 'desc')
      .limit(MAX_USERS)
      .get();
    return snapshot.docs.map((document) => document.data() as User);
  }
  async findUsernameOwner(username: string) {
    const snapshot = await this.usernames
      .doc(normalizeUsername(username))
      .get();
    if (!snapshot.exists) return null;
    const uid = String(snapshot.data()?.uid);
    return (await this.findById(uid))?.authType === 'username' ? uid : null;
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
    const ref = this.collection.doc(id);
    await this.db.runTransaction(async (transaction) => {
      const userSnapshot = await transaction.get(ref);
      if (!userSnapshot.exists) return;
      const user = userSnapshot.data() as User;
      const usernameRef =
        user.authType === 'username'
          ? this.usernames.doc(normalizeUsername(user.username))
          : undefined;
      const [countSnapshot, usernameSnapshot] = await Promise.all([
        transaction.get(this.counts),
        usernameRef ? transaction.get(usernameRef) : Promise.resolve(undefined),
      ]);
      const currentCount = countSnapshot.exists
        ? Number(countSnapshot.data()?.count ?? 0)
        : await this.countExistingUsers(transaction);
      transaction.delete(ref);
      if (usernameRef && usernameSnapshot?.data()?.uid === id)
        transaction.delete(usernameRef);
      transaction.set(this.counts, { count: Math.max(0, currentCount - 1) });
    });
  }

  private async currentCount(transaction: FirebaseFirestore.Transaction) {
    const countSnapshot = await transaction.get(this.counts);
    return countSnapshot.exists
      ? Number(countSnapshot.data()?.count ?? 0)
      : this.countExistingUsers(transaction);
  }

  private async countExistingUsers(transaction: FirebaseFirestore.Transaction) {
    const snapshot = await transaction.get(this.collection);
    return snapshot.size;
  }
}
