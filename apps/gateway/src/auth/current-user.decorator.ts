import { ExecutionContext, createParamDecorator } from '@nestjs/common';
import { UserProfile } from '@app/common';
import { AuthenticatedRequest } from './jwt-auth.guard';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UserProfile =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
