import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, retry, throwError, timeout, timer } from 'rxjs';
import { RpcEnvelope } from '@app/common';
import { isConnectionError, isTimeoutError } from './http-error';
import { requestContext } from './request-context';

export interface CallOptions {
  timeoutMs?: number;
  retries?: number;
}

const RETRY_BASE_DELAY_MS = 150;

/**
 * Thin wrapper around ClientProxy.send that adds the request id,
 * a timeout, and retries for transient transport failures.
 */
@Injectable()
export class ServiceClient {
  private readonly timeoutMs: number;
  private readonly readRetries: number;

  constructor(config: ConfigService) {
    this.timeoutMs = Number(config.get('RPC_TIMEOUT_MS') ?? 3000);
    this.readRetries = Number(config.get('RPC_READ_RETRIES') ?? 2);
  }

  /** Idempotent call: retried on connection errors and timeouts. */
  read<T>(client: ClientProxy, pattern: string, data: unknown, options: CallOptions = {}): Promise<T> {
    return this.call<T>(client, pattern, data, { retries: this.readRetries, ...options });
  }

  /** Call with side effects: never retried, so a slow reply cannot create duplicates. */
  write<T>(client: ClientProxy, pattern: string, data: unknown, options: CallOptions = {}): Promise<T> {
    return this.call<T>(client, pattern, data, { retries: 0, ...options });
  }

  private call<T>(client: ClientProxy, pattern: string, data: unknown, options: CallOptions): Promise<T> {
    const envelope: RpcEnvelope = { requestId: requestContext.getStore()?.requestId, data };
    const retries = options.retries ?? 0;

    return firstValueFrom(
      client.send<T>(pattern, envelope).pipe(
        timeout(options.timeoutMs ?? this.timeoutMs),
        retry({
          count: retries,
          // Application errors (404, 409, ...) are final; only transport problems are retried.
          delay: (err, attempt) =>
            isConnectionError(err) || isTimeoutError(err)
              ? timer(RETRY_BASE_DELAY_MS * attempt)
              : throwError(() => err),
        }),
      ),
    );
  }
}
