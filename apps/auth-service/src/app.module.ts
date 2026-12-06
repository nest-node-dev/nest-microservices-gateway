import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { NotificationsController } from './notifications.controller';
import { InMemoryUsersRepository } from './users/in-memory-users.repository';
import { USERS_REPOSITORY } from './users/users.repository';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN') ?? '1h' },
      }),
    }),
  ],
  controllers: [AuthController, NotificationsController],
  providers: [
    AuthService,
    // Swap this provider to move from the in-memory store to a database.
    { provide: USERS_REPOSITORY, useClass: InMemoryUsersRepository },
  ],
})
export class AppModule {}
