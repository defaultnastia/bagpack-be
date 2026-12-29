import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticate } from '../middleware/authenticate.js';
import { AppError } from '../errors/app-error.js';
import type { VerifyIdToken } from '../types/auth.js';
import { UserController } from '../controllers/user.controller.js';
import {
  validateCreateUser,
  validateUpdateUser,
} from '../middleware/validate.js';
import type { UserService } from '../services/user.service.js';
export function userRoutes(service: UserService, verifyIdToken: VerifyIdToken) {
  const router = Router();
  const c = new UserController(service);
  router.post(
    '/',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Too many signup attempts. Try again later.' },
    }),
    validateCreateUser,
    c.create,
  );
  router.use(authenticate(verifyIdToken));
  router.post('/me', c.initialize);
  router.get('/me', c.findMe);
  router.patch('/me', validateUpdateUser, c.updateMe);
  router.delete('/me', c.deleteMe);
  router.use('/:id', (req, _res, next) => {
    if (req.params.id !== req.authUser!.uid)
      return next(new AppError(404, 'User not found'));
    next();
  });
  router.get('/:id', c.findById);
  router.patch('/:id', validateUpdateUser, c.update);
  router.delete('/:id', c.delete);
  return router;
}
