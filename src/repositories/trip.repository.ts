import { FieldPath, type Firestore } from 'firebase-admin/firestore';
import type { Trip } from '../types/trip.js';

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

  constructor(private readonly db: Firestore) {
    this.collection = db.collection('trips');
  }

  async create(trip: Omit<Trip, 'id'>): Promise<Trip> {
    const document = this.collection.doc();
    const created = { ...trip, id: document.id };
    await document.set(created);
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
    await this.collection.doc(id).delete();
  }

  async deleteByUserId(userId: string): Promise<void> {
    while (true) {
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .limit(500)
        .get();
      if (snapshot.empty) return;
      const batch = this.db.batch();
      snapshot.docs.forEach((document) => batch.delete(document.ref));
      await batch.commit();
    }
  }
}
