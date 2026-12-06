export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

export interface UsersRepository {
  findById(id: string): Promise<UserRecord | undefined>;
  findByEmail(email: string): Promise<UserRecord | undefined>;
  create(user: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord>;
}

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');
