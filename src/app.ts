import express from 'express';
import { authenticate } from './middleware/authenticate.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { userRoutes } from './routes/user.routes.js';
import type { UserService } from './services/user.service.js';
import type { VerifyIdToken } from './types/auth.js';
export interface AppDependencies {
  userService: UserService;
  verifyIdToken: VerifyIdToken;
}
export function createApp(dependencies: AppDependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/users', userRoutes(dependencies.userService));
  app.get('/api/me', authenticate(dependencies.verifyIdToken), (req, res) =>
    res.json({ user: req.authUser }),
  );
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
