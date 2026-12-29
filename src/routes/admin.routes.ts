import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/require-admin.js';
import type { VerifyIdToken } from '../types/auth.js';
import type { UserService } from '../services/user.service.js';

export function adminRoutes(
  service: UserService,
  verifyIdToken: VerifyIdToken,
) {
  const router = Router();
  router.use(authenticate(verifyIdToken), requireAdmin);
  router.get('/users', async (_req, res, next) => {
    try {
      res.json({ users: await service.listForAdmin() });
    } catch (error) {
      next(error);
    }
  });
  router.post('/users/:username/temporary-password', async (req, res, next) => {
    try {
      const temporaryPassword = await service.setTemporaryPassword(
        String(req.params.username),
      );
      res.json({ temporaryPassword });
    } catch (error) {
      next(error);
    }
  });
  router.delete('/users/:id', async (req, res, next) => {
    try {
      await service.deleteForAdmin(String(req.params.id), req.authUser!.uid);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });
  return router;
}
