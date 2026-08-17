export interface AuthenticatedUser {
  uid: string;
  email?: string;
}
export type VerifyIdToken = (token: string) => Promise<AuthenticatedUser>;
