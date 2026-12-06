/** Injection tokens for the ClientProxy instances. */
export const AUTH_SERVICE = 'AUTH_SERVICE';
export const ORDERS_SERVICE = 'ORDERS_SERVICE';

export const REQUEST_ID_HEADER = 'x-request-id';

/** Request/response patterns (@MessagePattern): the caller waits for a reply. */
export const AuthPatterns = {
  SIGNUP: 'auth.signup',
  LOGIN: 'auth.login',
  VALIDATE_TOKEN: 'auth.validate-token',
  HEALTH: 'auth.health',
} as const;

export const OrderPatterns = {
  CREATE: 'orders.create',
  FIND_ALL: 'orders.find-all',
  FIND_ONE: 'orders.find-one',
  UPDATE_STATUS: 'orders.update-status',
  REMOVE: 'orders.remove',
  HEALTH: 'orders.health',
} as const;

/** Event patterns (@EventPattern): fire and forget, no reply. */
export const OrderEvents = {
  CREATED: 'order.created',
} as const;

export const DEFAULT_PORTS = {
  gateway: 3000,
  auth: 3001,
  orders: 3002,
} as const;
