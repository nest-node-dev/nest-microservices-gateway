import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  AuthPatterns,
  HealthStatus,
  LoginDto,
  LoginResult,
  RpcEnvelope,
  SignupDto,
  UserProfile,
} from '@app/common';
import { AuthService } from './auth.service';

/** Request/response handlers: the gateway waits for the returned value. */
@Controller()
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private readonly auth: AuthService) {}

  @MessagePattern(AuthPatterns.SIGNUP)
  signup(@Payload() msg: RpcEnvelope<SignupDto>): Promise<UserProfile> {
    this.logger.log(`[${msg.requestId}] signup ${msg.data.email}`);
    return this.auth.signup(msg.data);
  }

  @MessagePattern(AuthPatterns.LOGIN)
  login(@Payload() msg: RpcEnvelope<LoginDto>): Promise<LoginResult> {
    this.logger.log(`[${msg.requestId}] login ${msg.data.email}`);
    return this.auth.login(msg.data);
  }

  @MessagePattern(AuthPatterns.VALIDATE_TOKEN)
  validateToken(@Payload() msg: RpcEnvelope<{ token: string }>): Promise<UserProfile> {
    return this.auth.validateToken(msg.data.token);
  }

  @MessagePattern(AuthPatterns.HEALTH)
  health(): HealthStatus {
    return { service: 'auth-service', status: 'up', uptimeSeconds: Math.round(process.uptime()) };
  }
}
