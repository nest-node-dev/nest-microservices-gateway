import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';
import { OrderCreatedEvent, OrderEvents, RpcEnvelope } from '@app/common';

/**
 * Event handler. Unlike @MessagePattern, nothing is returned to the sender
 * and an error here never reaches the orders-service.
 * A real deployment would put this in its own notifications service.
 */
@Controller()
export class NotificationsController {
  private readonly logger = new Logger('Notifications');

  @EventPattern(OrderEvents.CREATED)
  onOrderCreated(@Payload() msg: RpcEnvelope<OrderCreatedEvent>): void {
    const { orderId, userId, total, itemCount } = msg.data;
    this.logger.log(
      `[${msg.requestId}] order ${orderId} created for user ${userId}: ${itemCount} item(s), total ${total}`,
    );
  }
}
