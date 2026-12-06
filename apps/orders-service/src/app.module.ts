import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AUTH_SERVICE, DEFAULT_PORTS } from '@app/common';
import { InMemoryOrdersRepository } from './orders/in-memory-orders.repository';
import { OrdersController } from './orders/orders.controller';
import { ORDERS_REPOSITORY } from './orders/orders.repository';
import { OrdersService } from './orders/orders.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClientsModule.registerAsync([
      {
        name: AUTH_SERVICE,
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.TCP,
          options: {
            host: config.get<string>('AUTH_HOST') ?? '127.0.0.1',
            port: Number(config.get('AUTH_PORT') ?? DEFAULT_PORTS.auth),
          },
        }),
      },
    ]),
  ],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    { provide: ORDERS_REPOSITORY, useClass: InMemoryOrdersRepository },
  ],
})
export class AppModule {}
