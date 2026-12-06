import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { REQUEST_ID_HEADER } from '@app/common';
import { toHttpError } from './http-error';

/** Global filter: every error leaves the gateway as the same JSON shape. */
@Catch()
export class RpcExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const { status, message, error } = toHttpError(exception);
    const requestId = request.headers?.[REQUEST_ID_HEADER];

    if (status >= 500) {
      const detail = exception instanceof Error ? exception.stack : JSON.stringify(exception);
      this.logger.error(`[${requestId}] ${status} ${request.method} ${request.url}`, detail);
    }

    response.status(status).json({
      statusCode: status,
      error,
      message,
      requestId,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
