import 'dotenv/config';
import { createApp } from './app.js';
import { firebaseAuth, firestore } from './config/firebase.js';
import { FirebaseAuthRepository } from './repositories/auth.repository.js';
import { FirestoreUserRepository } from './repositories/user.repository.js';
import { FirestoreTripRepository } from './repositories/trip.repository.js';
import { TripService } from './services/trip.service.js';
import { UserService } from './services/user.service.js';
const tripRepository = new FirestoreTripRepository(firestore);
const userService = new UserService(
  new FirestoreUserRepository(firestore),
  new FirebaseAuthRepository(firebaseAuth),
  tripRepository,
);
const tripService = new TripService(tripRepository);
const app = createApp({
  allowedOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  userService,
  tripService,
  verifyIdToken: async (token) => {
    const decoded = await firebaseAuth.verifyIdToken(token, true);
    return {
      uid: decoded.uid,
      ...(typeof decoded.name === 'string' ? { name: decoded.name } : {}),
      ...(decoded.email ? { email: decoded.email } : {}),
      ...(decoded.admin === true ? { admin: true } : {}),
    };
  },
});
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Server listening on port ${port}`));
