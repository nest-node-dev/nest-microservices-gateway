import { RpcException } from '@nestjs/microservices';

/**
 * Shape of the error object a service sends back over the transport.
 * The gateway filter turns it into an HTTP response.
 */
export interface RpcErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
}

const REASONS: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
};

export function rpcError(statusCode: number, message: string): RpcException {
  const body: RpcErrorBody = {
    statusCode,
    message,
    error: REASONS[statusCode] ?? 'Error',
  };
  return new RpcException(body);
}

export const rpcBadRequest = (message: string) => rpcError(400, message);
export const rpcUnauthorized = (message: string) => rpcError(401, message);
export const rpcNotFound = (message: string) => rpcError(404, message);
export const rpcConflict = (message: string) => rpcError(409, message);

export function isRpcErrorBody(value: unknown): value is RpcErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.statusCode === 'number' &&
    (typeof candidate.message === 'string' || Array.isArray(candidate.message))
  );
}
