import { Router } from 'express';
import { UserController } from '../controllers/user.controller.js';
import {
  validateCreateUser,
  validateUpdateUser,
} from '../middleware/validate.js';
import type { UserService } from '../services/user.service.js';
export function userRoutes(service: UserService) {
  const router = Router();
  const c = new UserController(service);
  router.post('/', validateCreateUser, c.create);
  router.get('/', c.findAll);
  router.get('/:id', c.findById);
  router.patch('/:id', validateUpdateUser, c.update);
  router.delete('/:id', c.delete);
  return router;
}
