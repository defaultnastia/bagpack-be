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
    app = createApp({
      userService: new UserService(
        new FirestoreUserRepository(firestore),
        new FirebaseAuthRepository(firebaseAuth),
      ),
      verifyIdToken: async (token) => {
        const decoded = await firebaseAuth.verifyIdToken(token);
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
    const email = `integration-${randomUUID()}@example.com`;
    const created = await request(app)
      .post('/api/users')
      .send({
        username: 'Integration Test',
        email,
        password: `T3st-${randomUUID()}`,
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
      username: 'Integration Test',
      email,
    });

    await request(app).delete(`/api/users/${userId}`).expect(204);
    await expect(firebaseAuth.getUser(userId)).rejects.toMatchObject({
      code: 'auth/user-not-found',
    });
    expect((await firestore.collection('users').doc(userId).get()).exists).toBe(
      false,
    );
  });
});
