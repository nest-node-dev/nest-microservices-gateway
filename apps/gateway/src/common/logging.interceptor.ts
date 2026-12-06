import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';
import { REQUEST_ID_HEADER } from '@app/common';
import { toHttpError } from './http-error';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    const log = (status: number) =>
      this.logger.log(
        `[${request.headers[REQUEST_ID_HEADER]}] ${request.method} ${request.originalUrl} ${status} +${Date.now() - startedAt}ms`,
      );

    return next.handle().pipe(
      tap({
        next: () => log(response.statusCode),
        error: (err) => log(toHttpError(err).status),
      }),
    );
  }
}
