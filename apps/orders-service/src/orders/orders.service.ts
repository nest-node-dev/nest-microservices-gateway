import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import {
  AUTH_SERVICE,
  CreateOrderPayload,
  Order,
  OrderCreatedEvent,
  OrderEvents,
  OrderRefPayload,
  OrderStatus,
  RpcEnvelope,
  UpdateOrderStatusPayload,
  rpcBadRequest,
  rpcNotFound,
} from '@app/common';
import { ORDERS_REPOSITORY, OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @Inject(ORDERS_REPOSITORY) private readonly orders: OrdersRepository,
    // Event bus connection. Events go to the service that hosts the notifications handler.
    @Inject(AUTH_SERVICE) private readonly events: ClientProxy,
  ) {}

  async create(payload: CreateOrderPayload, requestId?: string): Promise<Order> {
    const total = payload.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const order = await this.orders.create({
      userId: payload.userId,
      items: payload.items,
      total: Math.round(total * 100) / 100,
      status: OrderStatus.PENDING,
    });

    this.publishCreated(order, requestId);
    return order;
  }

  findAll(userId: string): Promise<Order[]> {
    return this.orders.findByUser(userId);
  }

  async findOne({ userId, orderId }: OrderRefPayload): Promise<Order> {
    const order = await this.orders.findById(orderId);
    // Orders of other users are reported as missing, not forbidden.
    if (!order || order.userId !== userId) {
      throw rpcNotFound(`Order ${orderId} not found`);
    }
    return order;
  }

  async updateStatus(payload: UpdateOrderStatusPayload): Promise<Order> {
    const order = await this.findOne(payload);
    if (order.status === OrderStatus.CANCELLED) {
      throw rpcBadRequest('Cancelled orders cannot be changed');
    }
    return this.orders.save({ ...order, status: payload.status });
  }

  async remove(ref: OrderRefPayload): Promise<{ deleted: true }> {
    const order = await this.findOne(ref);
    await this.orders.delete(order.id);
    return { deleted: true };
  }

  private publishCreated(order: Order, requestId?: string): void {
    const event: RpcEnvelope<OrderCreatedEvent> = {
      requestId,
      data: {
        orderId: order.id,
        userId: order.userId,
        total: order.total,
        itemCount: order.items.length,
      },
    };
    // emit() is fire and forget: a failing consumer must not fail the order.
    this.events.emit(OrderEvents.CREATED, event).subscribe({
      error: (err: Error) => this.logger.warn(`Could not publish ${OrderEvents.CREATED}: ${err.message}`),
    });
  }
}
