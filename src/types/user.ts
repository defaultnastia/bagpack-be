export interface User {
  id: string;
  username: string;
  email?: string;
  authType?: 'username' | 'google';
  createdAt: string;
  updatedAt: string;
}
export interface CreateUserInput {
  username: string;
  password: string;
}
export interface UpdateUserInput {
  username?: string;
  email?: string;
}

export interface AdminUser {
  id: string;
  username: string;
  createdAt: string;
  authType: 'username' | 'google';
}
