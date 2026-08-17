import { createApp } from '../../src/app.js';
import { UserService } from '../../src/services/user.service.js';
import {
  MemoryAuthRepository,
  MemoryUserRepository,
} from './memory-repositories.js';

export function createMockApp() {
  const users = new MemoryUserRepository();
  const auth = new MemoryAuthRepository();
  const app = createApp({
    userService: new UserService(users, auth),
    verifyIdToken: async (token) => {
      if (token !== 'valid-token') throw new Error('invalid');
      return { uid: 'firebase-user', email: 'me@example.com' };
    },
  });
  return { app, users, auth };
}
