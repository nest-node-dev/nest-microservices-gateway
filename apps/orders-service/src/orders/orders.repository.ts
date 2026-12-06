import { Order } from '@app/common';

export interface OrdersRepository {
  create(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<Order>;
  findByUser(userId: string): Promise<Order[]>;
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<Order>;
  delete(id: string): Promise<void>;
}

export const ORDERS_REPOSITORY = Symbol('ORDERS_REPOSITORY');
