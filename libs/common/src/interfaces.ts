/** Message wrapper so the request id travels with every TCP call. */
export interface RpcEnvelope<T = unknown> {
  requestId?: string;
  data: T;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface LoginResult {
  accessToken: string;
  expiresIn: string;
  user: UserProfile;
}

export interface TokenClaims {
  sub: string;
  email: string;
}

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  SHIPPED = 'SHIPPED',
  CANCELLED = 'CANCELLED',
}

export interface OrderItem {
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface OrderCreatedEvent {
  orderId: string;
  userId: string;
  total: number;
  itemCount: number;
}

export interface HealthStatus {
  service: string;
  status: 'up';
  uptimeSeconds: number;
}

/** Payloads for the orders patterns. */
export interface CreateOrderPayload {
  userId: string;
  items: OrderItem[];
}

export interface OrderRefPayload {
  userId: string;
  orderId: string;
}

export interface UpdateOrderStatusPayload extends OrderRefPayload {
  status: OrderStatus;
}
