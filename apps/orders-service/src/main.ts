import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { DEFAULT_PORTS } from '@app/common';
import { AppModule } from './app.module';

async function bootstrap() {
  // ConfigModule.forRoot() loads .env when AppModule is imported,
  // so process.env is already populated here.
  const host = process.env.ORDERS_BIND_HOST ?? '0.0.0.0';
  const port = Number(process.env.ORDERS_PORT ?? DEFAULT_PORTS.orders);

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.TCP,
    options: { host, port },
  });
  await app.listen();
  new Logger('orders-service').log(`TCP microservice listening on ${host}:${port}`);
}

void bootstrap();
