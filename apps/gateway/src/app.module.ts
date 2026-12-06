import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AUTH_SERVICE, DEFAULT_PORTS, ORDERS_SERVICE } from '@app/common';
import { AuthController } from './auth/auth.controller';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { LoggingInterceptor } from './common/logging.interceptor';
import { RpcExceptionFilter } from './common/rpc-exception.filter';
import { ServiceClient } from './common/service-client';
import { HealthController } from './health/health.controller';
import { OrdersController } from './orders/orders.controller';

function tcpClient(name: string, hostKey: string, portKey: string, defaultPort: number) {
  return {
    name,
    inject: [ConfigService],
    useFactory: (config: ConfigService) => ({
      transport: Transport.TCP as const,
      options: {
        host: config.get<string>(hostKey) ?? '127.0.0.1',
        port: Number(config.get(portKey) ?? defaultPort),
      },
    }),
  };
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClientsModule.registerAsync([
      tcpClient(AUTH_SERVICE, 'AUTH_HOST', 'AUTH_PORT', DEFAULT_PORTS.auth),
      tcpClient(ORDERS_SERVICE, 'ORDERS_HOST', 'ORDERS_PORT', DEFAULT_PORTS.orders),
    ]),
  ],
  controllers: [AuthController, OrdersController, HealthController],
  providers: [
    ServiceClient,
    JwtAuthGuard,
    { provide: APP_FILTER, useClass: RpcExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule {}
