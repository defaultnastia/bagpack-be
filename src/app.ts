import express from 'express';
import { authenticate } from './middleware/authenticate.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { userRoutes } from './routes/user.routes.js';
import { adminRoutes } from './routes/admin.routes.js';
import { publicTripRoutes, tripRoutes } from './routes/trip.routes.js';
import type { TripService } from './services/trip.service.js';
import type { UserService } from './services/user.service.js';
import type { VerifyIdToken } from './types/auth.js';
export interface AppDependencies {
  allowedOrigins?: string[];
  userService: UserService;
  tripService: TripService;
  verifyIdToken: VerifyIdToken;
}
export function createApp(dependencies: AppDependencies) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const origin = req.header('origin');
    res.vary('Origin');
    if (origin && dependencies.allowedOrigins?.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PATCH, DELETE, OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization, Content-Type',
      );
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.use(
    '/api/users',
    userRoutes(dependencies.userService, dependencies.verifyIdToken),
  );
  app.use(
    '/api/admin',
    adminRoutes(dependencies.userService, dependencies.verifyIdToken),
  );
  app.use(
    '/api/trips',
    tripRoutes(dependencies.tripService, dependencies.verifyIdToken),
  );
  app.use('/api/public/trips', publicTripRoutes(dependencies.tripService));
  app.get('/api/me', authenticate(dependencies.verifyIdToken), (req, res) =>
    res.json({ user: req.authUser }),
  );
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
