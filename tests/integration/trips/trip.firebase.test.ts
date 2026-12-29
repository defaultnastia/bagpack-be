import { randomUUID } from 'node:crypto';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import type { Express } from 'express';
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import request from 'supertest';
import { createApp } from '../../../src/app.js';
import { FirebaseAuthRepository } from '../../../src/repositories/auth.repository.js';
import { FirestoreTripRepository } from '../../../src/repositories/trip.repository.js';
import { FirestoreUserRepository } from '../../../src/repositories/user.repository.js';
import { TripService } from '../../../src/services/trip.service.js';
import { UserService } from '../../../src/services/user.service.js';

const projectId = 'demo-bagpack';
let firebaseApp: App;
let firebaseAuth: Auth;
let firestore: Firestore;
let app: Express;

async function resetEmulators() {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
  if (!authHost || !firestoreHost)
    throw new Error('Run through `npm run test:integration`');
  const responses = await Promise.all([
    fetch(`http://${authHost}/emulator/v1/projects/${projectId}/accounts`, {
      method: 'DELETE',
    }),
    fetch(
      `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
      { method: 'DELETE' },
    ),
  ]);
  for (const response of responses) {
    if (!response.ok)
      throw new Error(`Failed to reset emulator: HTTP ${response.status}`);
  }
}

async function signIn(email: string, password: string): Promise<string> {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST!;
  const response = await fetch(
    `http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  const result = (await response.json()) as { idToken?: string };
  if (!response.ok || !result.idToken)
    throw new Error('Could not sign into Auth emulator');
  return result.idToken;
}

describe('Trip API with Firebase emulators', () => {
  beforeAll(() => {
    if (
      !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      !process.env.FIRESTORE_EMULATOR_HOST
    )
      throw new Error('Firebase emulators are required');
    firebaseApp = initializeApp(
      { projectId },
      `trip-integration-${randomUUID()}`,
    );
    firebaseAuth = getAuth(firebaseApp);
    firestore = getFirestore(firebaseApp);
    const trips = new FirestoreTripRepository(firestore);
    app = createApp({
      userService: new UserService(
        new FirestoreUserRepository(firestore),
        new FirebaseAuthRepository(firebaseAuth),
        trips,
      ),
      tripService: new TripService(trips),
      verifyIdToken: async (token) => {
        const decoded = await firebaseAuth.verifyIdToken(token, true);
        return {
          uid: decoded.uid,
          ...(decoded.email ? { email: decoded.email } : {}),
        };
      },
    });
  });

  beforeEach(resetEmulators);
  afterAll(async () => {
    if (firebaseApp) await deleteApp(firebaseApp);
  });

  it('persists an owner trip, exposes its public view, and cascade deletes it', async () => {
    const email = `trip-${randomUUID()}@example.com`;
    const password = `T3st-${randomUUID()}`;
    const user = await request(app)
      .post('/api/users')
      .send({ username: 'Traveler', email, password })
      .expect(201);
    const token = await signIn(email, password);
    const created = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Emulated Trip', duration: 24 })
      .expect(201);

    expect(created.body.userId).toBe(user.body.id);
    expect(
      (await firestore.collection('trips').doc(created.body.id).get()).exists,
    ).toBe(true);
    await request(app).get(`/api/public/trips/${created.body.id}`).expect(200);
    await request(app)
      .delete(`/api/users/${user.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    expect(
      (await firestore.collection('trips').doc(created.body.id).get()).exists,
    ).toBe(false);
  });
});
