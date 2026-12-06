import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import type { Request } from 'express';
import { AUTH_SERVICE, AuthPatterns, UserProfile } from '@app/common';
import { ServiceClient } from '../common/service-client';

export interface AuthenticatedRequest extends Request {
  user: UserProfile;
}

/**
 * Pulls the bearer token from the request and has the auth-service verify it.
 * Failures from the service (401) reach the client through the exception filter.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH_SERVICE) private readonly authClient: ClientProxy,
    private readonly services: ServiceClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Missing bearer token');
    }

    request.user = await this.services.read<UserProfile>(
      this.authClient,
      AuthPatterns.VALIDATE_TOKEN,
      { token },
    );
    return true;
  }
}
