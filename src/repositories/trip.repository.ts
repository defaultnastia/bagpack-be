import { FieldPath, type Firestore } from 'firebase-admin/firestore';
import { AppError } from '../errors/app-error.js';
import type { Trip } from '../types/trip.js';

export const MAX_TRIPS_PER_USER = 5;

export interface TripRepository {
  create(trip: Omit<Trip, 'id'>): Promise<Trip>;
  findById(id: string): Promise<Trip | null>;
  findByUserId(userId: string): Promise<Trip[]>;
  findPublicPage(limit: number, afterId?: string): Promise<Trip[]>;
  update(id: string, data: Partial<Trip>): Promise<Trip>;
  delete(id: string): Promise<void>;
  deleteByUserId(userId: string): Promise<void>;
}

export class FirestoreTripRepository implements TripRepository {
  private readonly collection;
  private readonly counts;

  constructor(private readonly db: Firestore) {
    this.collection = db.collection('trips');
    this.counts = db.collection('metadata').doc('user-trip-counts');
  }

  async create(trip: Omit<Trip, 'id'>): Promise<Trip> {
    const document = this.collection.doc();
    const created = { ...trip, id: document.id };
    const countRef = this.counts.collection('users').doc(trip.userId);
    await this.db.runTransaction(async (transaction) => {
      const countSnapshot = await transaction.get(countRef);
      let count = countSnapshot.exists
        ? Number(countSnapshot.data()?.count ?? 0)
        : 0;
      if (!countSnapshot.exists) {
        const existingTrips = await transaction.get(
          this.collection.where('userId', '==', trip.userId),
        );
        count = existingTrips.size;
      }
      if (count >= MAX_TRIPS_PER_USER)
        throw new AppError(
          409,
          `A user can have at most ${MAX_TRIPS_PER_USER} trips`,
        );
      transaction.create(document, created);
      transaction.set(countRef, { count: count + 1 });
    });
    return created;
  }

  async findById(id: string): Promise<Trip | null> {
    const document = await this.collection.doc(id).get();
    return document.exists ? (document.data() as Trip) : null;
  }

  async findByUserId(userId: string): Promise<Trip[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs.map((document) => document.data() as Trip);
  }

  async findPublicPage(limit: number, afterId?: string): Promise<Trip[]> {
    let query = this.collection
      .where('isPrivate', '==', false)
      .orderBy(FieldPath.documentId())
      .limit(limit);
    if (afterId) query = query.startAfter(afterId);
    const snapshot = await query.get();
    return snapshot.docs.map((document) => document.data() as Trip);
  }

  async update(id: string, data: Partial<Trip>): Promise<Trip> {
    await this.collection.doc(id).update(data);
    const updated = await this.findById(id);
    if (!updated) throw new Error('Updated trip could not be read');
    return updated;
  }

  async delete(id: string): Promise<void> {
    const tripRef = this.collection.doc(id);
    await this.db.runTransaction(async (transaction) => {
      const tripSnapshot = await transaction.get(tripRef);
      if (!tripSnapshot.exists) return;
      const trip = tripSnapshot.data() as Trip;
      const countRef = this.counts.collection('users').doc(trip.userId);
      const countSnapshot = await transaction.get(countRef);
      let count = countSnapshot.exists
        ? Number(countSnapshot.data()?.count ?? 0)
        : 0;
      if (!countSnapshot.exists) {
        const existingTrips = await transaction.get(
          this.collection.where('userId', '==', trip.userId),
        );
        count = existingTrips.size;
      }
      transaction.delete(tripRef);
      transaction.set(countRef, { count: Math.max(0, count - 1) });
    });
  }

  async deleteByUserId(userId: string): Promise<void> {
    while (true) {
      const countRef = this.counts.collection('users').doc(userId);
      const hasMore = await this.db.runTransaction(async (transaction) => {
        const [snapshot, countSnapshot] = await Promise.all([
          transaction.get(
            this.collection.where('userId', '==', userId).limit(499),
          ),
          transaction.get(countRef),
        ]);
        const count = countSnapshot.exists
          ? Number(countSnapshot.data()?.count ?? 0)
          : snapshot.size;
        if (snapshot.empty) {
          transaction.set(countRef, { count: 0 });
          return false;
        }
        snapshot.docs.forEach((document) => transaction.delete(document.ref));
        transaction.set(countRef, {
          count: Math.max(0, count - snapshot.size),
        });
        return true;
      });
      if (!hasMore) return;
    }
  }
}
