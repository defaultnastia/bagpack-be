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
import { FirestoreUserRepository } from '../../../src/repositories/user.repository.js';
import { FirestoreTripRepository } from '../../../src/repositories/trip.repository.js';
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
  if (!authHost || !firestoreHost) {
    throw new Error(
      'Integration tests must run through `npm run test:integration`',
    );
  }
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

describe('User API with Firebase emulators', () => {
  beforeAll(() => {
    if (
      !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      !process.env.FIRESTORE_EMULATOR_HOST
    ) {
      throw new Error('Firebase Auth and Firestore emulators are required');
    }
    firebaseApp = initializeApp({ projectId }, `integration-${randomUUID()}`);
    firebaseAuth = getAuth(firebaseApp);
    firestore = getFirestore(firebaseApp);
    const tripRepository = new FirestoreTripRepository(firestore);
    app = createApp({
      userService: new UserService(
        new FirestoreUserRepository(firestore),
        new FirebaseAuthRepository(firebaseAuth),
        tripRepository,
      ),
      tripService: new TripService(tripRepository),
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

  it('creates and deletes the Auth user and Firestore profile', async () => {
    const username = `integration-${randomUUID().slice(0, 8)}`;
    const email = `${username}@accounts.bagpack.invalid`;
    const password = `T3st-${randomUUID()}`;
    const created = await request(app)
      .post('/api/users')
      .send({
        username,
        password,
      })
      .expect(201);
    const userId = created.body.id as string;

    expect(created.body).not.toHaveProperty('password');
    await expect(firebaseAuth.getUser(userId)).resolves.toMatchObject({
      email,
    });
    const profile = await firestore.collection('users').doc(userId).get();
    expect(profile.exists).toBe(true);
    expect(profile.data()).toMatchObject({
      id: userId,
      username,
      authType: 'username',
    });

    const signIn = await fetch(
      `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
    );
    const { idToken } = (await signIn.json()) as { idToken?: string };
    if (!signIn.ok || !idToken)
      throw new Error('Could not sign into Auth emulator');
    // Simulate a missing profile to verify that Auth identity can restore it.
    await firestore.collection('users').doc(userId).delete();
    await firestore
      .collection('metadata')
      .doc('account-counts')
      .set({ count: 0 });
    const initialized = await Promise.all([
      request(app)
        .post('/api/users/me')
        .set('Authorization', `Bearer ${idToken}`)
        .expect(200),
      request(app)
        .post('/api/users/me')
        .set('Authorization', `Bearer ${idToken}`)
        .expect(200),
    ]);
    expect(initialized[0].body).toEqual(initialized[1].body);
    expect(initialized[0].body).toMatchObject({
      id: userId,
      username,
      authType: 'username',
    });
    expect(initialized[0].body).not.toHaveProperty('email');
    await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${idToken}`)
      .send({ username: 'Edited profile' })
      .expect(200);
    const repeated = await request(app)
      .post('/api/users/me')
      .set('Authorization', `Bearer ${idToken}`)
      .expect(200);
    expect(repeated.body.username).toBe('Edited profile');

    await request(app)
      .delete('/api/users/me')
      .set('Authorization', `Bearer ${idToken}`)
      .expect(204);
    await request(app)
      .get('/api/trips')
      .set('Authorization', `Bearer ${idToken}`)
      .expect(401);
    await expect(firebaseAuth.getUser(userId)).rejects.toMatchObject({
      code: 'auth/user-not-found',
    });
    expect((await firestore.collection('users').doc(userId).get()).exists).toBe(
      false,
    );
  });
});
