export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}
export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
}
export interface UpdateUserInput {
  username?: string;
  email?: string;
}
