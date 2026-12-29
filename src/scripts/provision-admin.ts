import 'dotenv/config';
import { firebaseAuth, firestore } from '../config/firebase.js';
import { FirestoreUserRepository } from '../repositories/user.repository.js';
import { normalizeUsername, usernameAuthEmail } from '../utils/username.js';

const username = normalizeUsername(process.env.ADMIN_USERNAME || 'amypond');
const password = process.env.ADMIN_PASSWORD;
if (!password || password.length < 16) {
  throw new Error(
    'Set a unique ADMIN_PASSWORD of at least 16 characters in the backend environment',
  );
}

const email = usernameAuthEmail(username);
async function provisionAdmin() {
  let uid: string;
  let createdAccount = false;
  try {
    const existing = await firebaseAuth.getUserByEmail(email);
    uid = existing.uid;
    await firebaseAuth.updateUser(uid, {
      password,
      displayName: username,
      disabled: false,
    });
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : '';
    if (code !== 'auth/user-not-found') throw error;
    const user = await firebaseAuth.createUser({
      email,
      password,
      displayName: username,
    });
    uid = user.uid;
    createdAccount = true;
  }

  try {
    await firebaseAuth.setCustomUserClaims(uid, { admin: true });
    const now = new Date().toISOString();
    await new FirestoreUserRepository(firestore).createIfAbsent({
      id: uid,
      username,
      authType: 'username',
      createdAt: now,
      updatedAt: now,
    });
    console.log(
      `Admin account ${username} is ready. Sign out and sign in again to refresh its admin claim.`,
    );
  } catch (error) {
    if (createdAccount)
      await firebaseAuth.deleteUser(uid).catch(() => undefined);
    throw error;
  }
}

void provisionAdmin();
