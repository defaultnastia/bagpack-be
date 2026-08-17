import 'dotenv/config';
import { createApp } from './app.js';
import { firebaseAuth, firestore } from './config/firebase.js';
import { FirebaseAuthRepository } from './repositories/auth.repository.js';
import { FirestoreUserRepository } from './repositories/user.repository.js';
import { UserService } from './services/user.service.js';
const userService = new UserService(
  new FirestoreUserRepository(firestore),
  new FirebaseAuthRepository(firebaseAuth),
);
const app = createApp({
  userService,
  verifyIdToken: async (token) => {
    const decoded = await firebaseAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      ...(decoded.email ? { email: decoded.email } : {}),
    };
  },
});
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Server listening on port ${port}`));
