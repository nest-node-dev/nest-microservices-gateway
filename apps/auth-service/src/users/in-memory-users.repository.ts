import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { UserRecord, UsersRepository } from './users.repository';

@Injectable()
export class InMemoryUsersRepository implements UsersRepository {
  private readonly users = new Map<string, UserRecord>();

  async findById(id: string): Promise<UserRecord | undefined> {
    return this.users.get(id);
  }

  async findByEmail(email: string): Promise<UserRecord | undefined> {
    const needle = email.toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === needle) return user;
    }
    return undefined;
  }

  async create(user: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    const record: UserRecord = {
      ...user,
      email: user.email.toLowerCase(),
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.users.set(record.id, record);
    return record;
  }
}
