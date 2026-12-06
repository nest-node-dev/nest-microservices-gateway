import { ClientProxy, RpcException } from '@nestjs/microservices';
import { of } from 'rxjs';
import { OrderEvents, OrderStatus } from '@app/common';
import { InMemoryOrdersRepository } from './in-memory-orders.repository';
import { OrdersService } from './orders.service';

function build() {
  const emit = jest.fn().mockReturnValue(of(undefined));
  const events = { emit } as unknown as ClientProxy;
  const service = new OrdersService(new InMemoryOrdersRepository(), events);
  return { service, emit };
}

const items = [
  { sku: 'A', quantity: 2, unitPrice: 10.5 },
  { sku: 'B', quantity: 1, unitPrice: 4 },
];

async function errorOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (err) {
    return err instanceof RpcException ? err.getError() : err;
  }
  throw new Error('expected promise to reject');
}

describe('OrdersService', () => {
  it('creates a pending order with a computed total and emits order.created', async () => {
    const { service, emit } = build();

    const order = await service.create({ userId: 'u1', items }, 'req-1');

    expect(order.total).toBe(25);
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(emit).toHaveBeenCalledWith(
      OrderEvents.CREATED,
      expect.objectContaining({
        requestId: 'req-1',
        data: expect.objectContaining({ orderId: order.id, userId: 'u1', itemCount: 2 }),
      }),
    );
  });

  it('lists only the orders of the requesting user', async () => {
    const { service } = build();
    await service.create({ userId: 'u1', items });
    await service.create({ userId: 'u2', items });

    const mine = await service.findAll('u1');

    expect(mine).toHaveLength(1);
    expect(mine[0].userId).toBe('u1');
  });

  it('throws 404 for an unknown order', async () => {
    const { service } = build();

    const error = await errorOf(service.findOne({ userId: 'u1', orderId: 'missing' }));

    expect(error).toMatchObject({ statusCode: 404 });
  });

  it('throws 404 when the order belongs to someone else', async () => {
    const { service } = build();
    const order = await service.create({ userId: 'u1', items });

    const error = await errorOf(service.findOne({ userId: 'u2', orderId: order.id }));

    expect(error).toMatchObject({ statusCode: 404 });
  });

  it('updates the status and then deletes the order', async () => {
    const { service } = build();
    const order = await service.create({ userId: 'u1', items });

    const updated = await service.updateStatus({
      userId: 'u1',
      orderId: order.id,
      status: OrderStatus.PAID,
    });
    expect(updated.status).toBe(OrderStatus.PAID);

    await service.remove({ userId: 'u1', orderId: order.id });
    const error = await errorOf(service.findOne({ userId: 'u1', orderId: order.id }));
    expect(error).toMatchObject({ statusCode: 404 });
  });
});
