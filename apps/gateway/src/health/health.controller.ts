import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  AUTH_SERVICE,
  AuthPatterns,
  HealthStatus,
  ORDERS_SERVICE,
  OrderPatterns,
} from '@app/common';
import { ServiceClient } from '../common/service-client';

type ServiceReport = { status: 'up' | 'down'; uptimeSeconds?: number };

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    @Inject(ORDERS_SERVICE) private readonly ordersClient: ClientProxy,
    private readonly services: ServiceClient,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Gateway and downstream service health' })
  async check(@Res({ passthrough: true }) res: Response) {
    const [auth, orders] = await Promise.all([
      this.probe(this.authClient, AuthPatterns.HEALTH),
      this.probe(this.ordersClient, OrderPatterns.HEALTH),
    ]);

    const healthy = auth.status === 'up' && orders.status === 'up';
    if (!healthy) res.status(503);

    return {
      status: healthy ? 'ok' : 'degraded',
      gateway: { status: 'up', uptimeSeconds: Math.round(process.uptime()) },
      services: { auth, orders },
    };
  }

  private async probe(client: ClientProxy, pattern: string): Promise<ServiceReport> {
    try {
      // Short timeout and no retries: a health check should answer fast.
      const result = await this.services.read<HealthStatus>(client, pattern, {}, {
        timeoutMs: 1000,
        retries: 0,
      });
      return { status: 'up', uptimeSeconds: result.uptimeSeconds };
    } catch {
      return { status: 'down' };
    }
  }
}
