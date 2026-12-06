import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { TimeoutError } from 'rxjs';
import { toHttpError } from './http-error';
import { RpcExceptionFilter } from './rpc-exception.filter';

function hostFor(request: object) {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  return { host, status, json };
}

describe('toHttpError', () => {
  it('maps an RpcException carrying a status code', () => {
    const err = new RpcException({ statusCode: 404, message: 'Order x not found', error: 'Not Found' });

    expect(toHttpError(err)).toEqual({ status: 404, message: 'Order x not found', error: 'Not Found' });
  });

  it('maps the plain object that a remote RpcException turns into over TCP', () => {
    const err = { statusCode: 409, message: 'Email is already registered' };

    expect(toHttpError(err)).toMatchObject({ status: 409, error: 'Conflict' });
  });

  it('falls back to 500 for an out-of-range status code', () => {
    expect(toHttpError({ statusCode: 200, message: 'odd' }).status).toBe(500);
  });

  it('keeps the status and message list of validation errors', () => {
    const err = new BadRequestException(['email must be an email', 'password is too short']);

    expect(toHttpError(err)).toEqual({
      status: 400,
      message: ['email must be an email', 'password is too short'],
      error: 'Bad Request',
    });
  });

  it('keeps the status of gateway-side HttpExceptions', () => {
    expect(toHttpError(new UnauthorizedException('Missing bearer token')).status).toBe(401);
    expect(toHttpError(new ForbiddenException()).status).toBe(403);
  });

  it('maps an rxjs timeout to 504', () => {
    expect(toHttpError(new TimeoutError()).status).toBe(504);
  });

  it('maps a refused connection to 503', () => {
    const refused = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3001'), {
      code: 'ECONNREFUSED',
    });

    expect(toHttpError(refused).status).toBe(503);
  });

  it('maps an AggregateError of refused connections to 503', () => {
    const refused = Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });

    expect(toHttpError(new AggregateError([refused])).status).toBe(503);
  });

  it('hides the details of unknown errors behind a 500', () => {
    const result = toHttpError(new Error('database password is hunter2'));

    expect(result.status).toBe(500);
    expect(result.message).toBe('Internal server error');
  });

  it('treats the transport generic error reply as a 500', () => {
    expect(toHttpError({ status: 'error', message: 'Internal server error' }).status).toBe(500);
  });
});

describe('RpcExceptionFilter', () => {
  const request = {
    method: 'GET',
    url: '/orders/abc',
    headers: { 'x-request-id': 'req-123' },
  };

  it('writes the mapped status and a uniform JSON body', () => {
    const { host, status, json } = hostFor(request);

    new RpcExceptionFilter().catch(
      new RpcException({ statusCode: 404, message: 'Order abc not found' }),
      host,
    );

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        message: 'Order abc not found',
        requestId: 'req-123',
        path: '/orders/abc',
      }),
    );
  });

  it('answers 503 when the service cannot be reached', () => {
    const { host, status } = hostFor(request);
    const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });

    new RpcExceptionFilter().catch(refused, host);

    expect(status).toHaveBeenCalledWith(503);
  });
});
