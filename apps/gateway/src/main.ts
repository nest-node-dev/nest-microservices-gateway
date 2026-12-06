import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { DEFAULT_PORTS } from '@app/common';
import { AppModule } from './app.module';
import { requestIdMiddleware } from './common/request-context';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(requestIdMiddleware);
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Gateway API')
    .setDescription('HTTP entry point for the auth and orders microservices')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  // ConfigModule.forRoot() loads .env when AppModule is imported.
  const port = Number(process.env.GATEWAY_PORT ?? DEFAULT_PORTS.gateway);
  await app.listen(port);
  new Logger('gateway').log(`HTTP gateway on http://localhost:${port} (Swagger at /docs)`);
}

void bootstrap();
