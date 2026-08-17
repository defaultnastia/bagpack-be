import type { Auth } from 'firebase-admin/auth';
export interface AuthRepository {
  createUser(email: string, password: string): Promise<{ uid: string }>;
  updateEmail(id: string, email: string): Promise<void>;
  deleteUser(id: string): Promise<void>;
}
export class FirebaseAuthRepository implements AuthRepository {
  constructor(private readonly auth: Auth) {}
  async createUser(email: string, password: string) {
    return this.auth.createUser({ email, password });
  }
  async updateEmail(id: string, email: string) {
    await this.auth.updateUser(id, { email });
  }
  async deleteUser(id: string) {
    await this.auth.deleteUser(id);
  }
}
