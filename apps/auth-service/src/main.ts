import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { DEFAULT_PORTS } from '@app/common';
import { AppModule } from './app.module';

async function bootstrap() {
  // ConfigModule.forRoot() loads .env when AppModule is imported,
  // so process.env is already populated here.
  const host = process.env.AUTH_BIND_HOST ?? '0.0.0.0';
  const port = Number(process.env.AUTH_PORT ?? DEFAULT_PORTS.auth);

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.TCP,
    options: { host, port },
  });
  await app.listen();
  new Logger('auth-service').log(`TCP microservice listening on ${host}:${port}`);
}

void bootstrap();
