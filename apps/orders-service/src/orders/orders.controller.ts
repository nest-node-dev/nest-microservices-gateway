import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  CreateOrderPayload,
  HealthStatus,
  Order,
  OrderPatterns,
  OrderRefPayload,
  RpcEnvelope,
  UpdateOrderStatusPayload,
} from '@app/common';
import { OrdersService } from './orders.service';

@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @MessagePattern(OrderPatterns.CREATE)
  create(@Payload() msg: RpcEnvelope<CreateOrderPayload>): Promise<Order> {
    return this.orders.create(msg.data, msg.requestId);
  }

  @MessagePattern(OrderPatterns.FIND_ALL)
  findAll(@Payload() msg: RpcEnvelope<{ userId: string }>): Promise<Order[]> {
    return this.orders.findAll(msg.data.userId);
  }

  @MessagePattern(OrderPatterns.FIND_ONE)
  findOne(@Payload() msg: RpcEnvelope<OrderRefPayload>): Promise<Order> {
    return this.orders.findOne(msg.data);
  }

  @MessagePattern(OrderPatterns.UPDATE_STATUS)
  updateStatus(@Payload() msg: RpcEnvelope<UpdateOrderStatusPayload>): Promise<Order> {
    return this.orders.updateStatus(msg.data);
  }

  @MessagePattern(OrderPatterns.REMOVE)
  remove(@Payload() msg: RpcEnvelope<OrderRefPayload>): Promise<{ deleted: true }> {
    return this.orders.remove(msg.data);
  }

  @MessagePattern(OrderPatterns.HEALTH)
  health(): HealthStatus {
    return { service: 'orders-service', status: 'up', uptimeSeconds: Math.round(process.uptime()) };
  }
}
