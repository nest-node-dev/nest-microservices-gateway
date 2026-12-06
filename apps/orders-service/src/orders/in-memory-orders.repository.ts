import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Order } from '@app/common';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class InMemoryOrdersRepository implements OrdersRepository {
  private readonly orders = new Map<string, Order>();

  async create(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order> {
    const now = new Date().toISOString();
    const record: Order = { ...order, id: randomUUID(), createdAt: now, updatedAt: now };
    this.orders.set(record.id, record);
    return record;
  }

  async findByUser(userId: string): Promise<Order[]> {
    return [...this.orders.values()].filter((order) => order.userId === userId);
  }

  async findById(id: string): Promise<Order | undefined> {
    return this.orders.get(id);
  }

  async save(order: Order): Promise<Order> {
    const updated = { ...order, updatedAt: new Date().toISOString() };
    this.orders.set(updated.id, updated);
    return updated;
  }

  async delete(id: string): Promise<void> {
    this.orders.delete(id);
  }
}
