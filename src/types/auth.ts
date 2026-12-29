export interface AuthenticatedUser {
  uid: string;
  email?: string;
  name?: string;
}
export type VerifyIdToken = (token: string) => Promise<AuthenticatedUser>;
