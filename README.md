# nest-microservices-gateway

An API gateway in front of two NestJS microservices, in one monorepo. The gateway speaks HTTP to clients and TCP to the services through `@nestjs/microservices`. No external broker is needed to run it.

## Architecture

```
                      HTTP :3000
   client  ───────────────────────────►  +----------------------------+
   (curl, browser, Swagger UI)           |          gateway           |
                                         |  - request id + logging    |
                                         |  - ValidationPipe (DTOs)   |
                                         |  - JwtAuthGuard            |
                                         |  - timeout + retry (RxJS)  |
                                         |  - error -> HTTP filter    |
                                         +--------+--------------+----+
                                                  |              |
                              TCP :3001           |              |        TCP :3002
                     @MessagePattern (req/res)    |              |  @MessagePattern (req/res)
                                                  v              v
                              +-------------------+--+        +--+--------------------+
                              |     auth-service     |        |     orders-service    |
                              |  auth.signup         |        |  orders.create        |
                              |  auth.login          |        |  orders.find-all      |
                              |  auth.validate-token |        |  orders.find-one      |
                              |  auth.health         |        |  orders.update-status |
                              |                      |        |  orders.remove        |
                              |  in-memory users     |        |  orders.health        |
                              |  (repository iface)  |        |                       |
                              |                      |        |  in-memory orders     |
                              |  notifications:      | <------+  (repository iface)  |
                              |  @EventPattern       | order.created (fire & forget)  |
                              |  'order.created'     |        +-----------------------+
                              +----------------------+
```

Two kinds of messages are used:

- `@MessagePattern` (request/response): the gateway sends a message and waits for the reply or the error. Used for everything the HTTP client needs an answer to.
- `@EventPattern` (fire and forget): `orders-service` emits `order.created` after storing an order. The handler in `auth-service` (`notifications.controller.ts`) only logs it. The sender never waits and never sees handler errors. In a real system the handler would live in its own notifications service; it is parked in `auth-service` to keep the demo at three processes.

## Layout

```
apps/
  gateway/          HTTP app: controllers, guard, filter, interceptor, service client
  auth-service/     TCP app: users repository, bcrypt, JWT, notifications handler
  orders-service/   TCP app: orders repository, order handlers, event publisher
libs/
  common/           shared DTOs, message patterns, constants, RPC error helpers
```

## Gateway behaviour

| Concern | Where | How |
| --- | --- | --- |
| Validation | `main.ts` | Global `ValidationPipe` (whitelist, forbid unknown fields) on the DTOs in `libs/common` |
| Authentication | `auth/jwt-auth.guard.ts` | Reads the bearer token and sends `auth.validate-token` to `auth-service`, which verifies signature, expiry and that the user still exists |
| Request id | `common/request-context.ts` | Uses `x-request-id` from the client or generates one, echoes it in the response, and puts it in every TCP message so service logs line up |
| Logging | `common/logging.interceptor.ts` | One line per request: id, method, URL, status, duration |
| Timeout and retry | `common/service-client.ts` | `timeout()` on every call. Reads retry on connection errors and timeouts with a growing delay. Writes are never retried |
| Error mapping | `common/http-error.ts`, `common/rpc-exception.filter.ts` | See below |
| Health | `health/health.controller.ts` | `GET /health` pings both services, returns 200 or 503 with per-service state |

Services signal failures by throwing `rpcError(statusCode, message)` (an `RpcException` carrying a status code). The gateway filter maps errors like this:

| Source | HTTP status |
| --- | --- |
| `RpcException` from a service with `statusCode` (404, 409, 401, ...) | that status |
| Gateway validation or `HttpException` | its own status |
| RxJS `TimeoutError` | 504 |
| Connection refused / reset | 503 |
| Anything else | 500, generic message |

Every error body has the same shape:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Order 123 not found",
  "requestId": "6f0d3c1e-...",
  "path": "/orders/123",
  "timestamp": "2025-01-01T12:00:00.000Z"
}
```

## Setup

Requirements: Node 20 or newer (developed on 22), npm.

```bash
npm install
cp .env.example .env     # on Windows PowerShell: Copy-Item .env.example .env
```

### Run locally

One terminal per app:

```bash
npm run start:auth       # TCP :3001
npm run start:orders     # TCP :3002
npm run start:gateway    # HTTP :3000
```

Or all three with watch mode in one terminal:

```bash
npm run start:dev
```

Production build and run:

```bash
npm run build
npm run start:prod:auth
npm run start:prod:orders
npm run start:prod:gateway
```

Swagger UI: http://localhost:3000/docs

### Run with Docker

```bash
docker compose up --build
```

A single multi-stage `Dockerfile` builds any app through the `APP` build argument. Compose starts `auth-service`, `orders-service` and `gateway`, wires them by service name, and publishes only the gateway on port 3000. Values from `.env` (`JWT_SECRET`, `GATEWAY_PORT`, ...) are picked up by Compose.

### Tests

```bash
npm test
```

Covers the gateway error mapping and exception filter, the auth service handlers (signup, login, token validation) and the orders service (ownership, 404s, event emission).

## Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/signup` | no | Register a user |
| POST | `/auth/login` | no | Get a JWT |
| GET | `/auth/me` | yes | Current user |
| POST | `/orders` | yes | Create an order |
| GET | `/orders` | yes | List own orders |
| GET | `/orders/:id` | yes | Get one order |
| PATCH | `/orders/:id/status` | yes | Set status (`PENDING`, `PAID`, `SHIPPED`, `CANCELLED`) |
| DELETE | `/orders/:id` | yes | Delete an order |
| GET | `/health` | no | Gateway and service health |

### curl examples

```bash
# sign up
curl -s -X POST localhost:3000/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","name":"Ada Lovelace","password":"correct-horse-battery"}'

# log in and keep the token
TOKEN=$(curl -s -X POST localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse-battery"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).accessToken')

# create an order (auth-service logs the order.created event)
curl -s -X POST localhost:3000/orders \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"items":[{"sku":"KEYBOARD-01","quantity":2,"unitPrice":49.9}]}'

# list orders
curl -s localhost:3000/orders -H "Authorization: Bearer $TOKEN"

# mark an order as paid
curl -s -X PATCH localhost:3000/orders/<order-id>/status \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"PAID"}'

# bad token -> 401
curl -i localhost:3000/orders -H 'Authorization: Bearer nonsense'

# unknown order -> 404
curl -i localhost:3000/orders/does-not-exist -H "Authorization: Bearer $TOKEN"

# duplicate signup -> 409, invalid body -> 400
curl -i -X POST localhost:3000/auth/signup -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","name":"Ada Lovelace","password":"correct-horse-battery"}'
curl -i -X POST localhost:3000/auth/signup -H 'Content-Type: application/json' \
  -d '{"email":"not-an-email"}'

# health
curl -s localhost:3000/health
```

## Configuration

See `.env.example`.

| Variable | Default | Used by |
| --- | --- | --- |
| `GATEWAY_PORT` | 3000 | gateway |
| `AUTH_HOST`, `AUTH_PORT` | 127.0.0.1, 3001 | gateway, orders-service (client); auth-service (`AUTH_PORT`, listen port) |
| `ORDERS_HOST`, `ORDERS_PORT` | 127.0.0.1, 3002 | gateway (client); orders-service (`ORDERS_PORT`, listen port) |
| `RPC_TIMEOUT_MS` | 3000 | gateway |
| `RPC_READ_RETRIES` | 2 | gateway |
| `JWT_SECRET` | none, required | auth-service |
| `JWT_EXPIRES_IN` | 1h | auth-service |
| `BCRYPT_ROUNDS` | 10 | auth-service |

## Swapping the transport

TCP is configured in two places per service: the server in `main.ts` and the client in `app.module.ts` (`ClientsModule.registerAsync`). Handlers, patterns, the service client and the filter stay unchanged. For Redis, NATS or RabbitMQ, change the `transport` and `options` on both sides, and install the driver.

Redis (`npm i ioredis`):

```ts
{ transport: Transport.REDIS, options: { host: 'redis', port: 6379 } }
```

NATS (`npm i nats`):

```ts
{ transport: Transport.NATS, options: { servers: ['nats://nats:4222'] } }
```

RabbitMQ (`npm i amqplib amqp-connection-manager`):

```ts
{ transport: Transport.RMQ, options: { urls: ['amqp://rabbitmq:5672'], queue: 'auth_queue' } }
```

Notes when moving to a broker:

- Add the broker as a service in `docker-compose.yml` and point the services at it.
- With RabbitMQ each service listens on its own queue, and each client names the queue it talks to. `orders-service` publishes `order.created` to the queue of the service that handles it.
- Connection errors are reported differently per transport. The `ECONNREFUSED` check in `common/http-error.ts` is TCP-specific, so extend it for the driver you pick. Timeouts and `RpcException` mapping work the same.

## Notes and limits

- Users and orders live in memory and are lost on restart. Both stores sit behind a repository interface (`USERS_REPOSITORY`, `ORDERS_REPOSITORY`); replace the provider in the module to use a database.
- The TCP transport has no authentication or encryption. Keep the services on a private network; only the gateway is published.
- `JWT_SECRET` in `.env.example` is a placeholder.
