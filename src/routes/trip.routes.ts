import { Router } from 'express';
import { TripController } from '../controllers/trip.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import {
  validateCreateTrip,
  validateUpdateTrip,
} from '../middleware/validate-trip.js';
import type { TripService } from '../services/trip.service.js';
import type { VerifyIdToken } from '../types/auth.js';

export function tripRoutes(service: TripService, verifyIdToken: VerifyIdToken) {
  const router = Router();
  const controller = new TripController(service);
  router.use(authenticate(verifyIdToken));
  router.post('/', validateCreateTrip, controller.create);
  router.get('/', controller.findAll);
  router.get('/:id', controller.findById);
  router.patch('/:id', validateUpdateTrip, controller.update);
  router.delete('/:id', controller.delete);
  return router;
}

export function publicTripRoutes(service: TripService) {
  const router = Router();
  const controller = new TripController(service);
  router.get('/', controller.findPublic);
  router.get('/:id', controller.findPublicById);
  return router;
}
