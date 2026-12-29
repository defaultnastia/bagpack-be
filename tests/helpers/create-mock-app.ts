import { createApp } from '../../src/app.js';
import { UserService } from '../../src/services/user.service.js';
import { TripService } from '../../src/services/trip.service.js';
import {
  MemoryAuthRepository,
  MemoryTripRepository,
  MemoryUserRepository,
} from './memory-repositories.js';

export function createMockApp(allowedOrigins: string[] = []) {
  const users = new MemoryUserRepository();
  const auth = new MemoryAuthRepository();
  const trips = new MemoryTripRepository();
  const app = createApp({
    allowedOrigins,
    userService: new UserService(users, auth, trips),
    tripService: new TripService(trips),
    verifyIdToken: async (token) => {
      if (token === 'valid-token')
        return { uid: 'firebase-user', email: 'me@example.com' };
      if (token === 'admin-token')
        return { uid: 'admin-user', name: 'amypond', admin: true };
      if (token.startsWith('user-')) return { uid: token };
      throw new Error('invalid');
    },
  });
  return { app, users, auth, trips };
}
