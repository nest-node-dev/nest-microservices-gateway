import { HttpException, HttpStatus } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { STATUS_CODES } from 'node:http';
import { isRpcErrorBody } from '@app/common';

export interface HttpErrorInfo {
  status: number;
  message: string | string[];
  error: string;
}

const CONNECTION_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE', 'ETIMEDOUT'];

function reason(status: number): string {
  return STATUS_CODES[status] ?? 'Error';
}

export function isTimeoutError(err: unknown): boolean {
  return err instanceof Error && err.name === 'TimeoutError';
}

/** True when the TCP connection to a service could not be made or was dropped. */
export function isConnectionError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const candidate = err as { code?: unknown; message?: unknown; errors?: unknown[] };

  if (typeof candidate.code === 'string' && CONNECTION_CODES.includes(candidate.code)) return true;
  // Node tries IPv4 and IPv6 for "localhost" and reports an AggregateError.
  if (Array.isArray(candidate.errors) && candidate.errors.some(isConnectionError)) return true;
  return (
    typeof candidate.message === 'string' &&
    CONNECTION_CODES.some((code) => (candidate.message as string).includes(code))
  );
}

/**
 * Maps anything thrown while serving a gateway request to an HTTP error.
 * Errors from a microservice arrive as the plain object the service threw
 * inside an RpcException, so those are recognised by shape.
 */
export function toHttpError(exception: unknown): HttpErrorInfo {
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const body = exception.getResponse();
    if (typeof body === 'object' && body !== null) {
      const { message, error } = body as { message?: string | string[]; error?: string };
      return { status, message: message ?? exception.message, error: error ?? reason(status) };
    }
    return { status, message: String(body), error: reason(status) };
  }

  if (exception instanceof RpcException) {
    return toHttpError(exception.getError());
  }

  if (isRpcErrorBody(exception)) {
    const status =
      exception.statusCode >= 400 && exception.statusCode <= 599
        ? exception.statusCode
        : HttpStatus.INTERNAL_SERVER_ERROR;
    return { status, message: exception.message, error: exception.error ?? reason(status) };
  }

  if (isTimeoutError(exception)) {
    return {
      status: HttpStatus.GATEWAY_TIMEOUT,
      message: 'The service did not answer in time',
      error: reason(HttpStatus.GATEWAY_TIMEOUT),
    };
  }

  if (isConnectionError(exception)) {
    return {
      status: HttpStatus.SERVICE_UNAVAILABLE,
      message: 'The service is unavailable',
      error: reason(HttpStatus.SERVICE_UNAVAILABLE),
    };
  }

  // Unknown failures (including the transport's generic "Internal server error"
  // reply) are not leaked to the client.
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    message: 'Internal server error',
    error: reason(HttpStatus.INTERNAL_SERVER_ERROR),
  };
}
