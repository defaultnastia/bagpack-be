export interface AuthenticatedUser {
  uid: string;
  email?: string;
  name?: string;
  admin?: boolean;
}
export type VerifyIdToken = (token: string) => Promise<AuthenticatedUser>;
