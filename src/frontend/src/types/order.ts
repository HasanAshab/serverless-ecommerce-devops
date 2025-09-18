export enum OrderStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}

export interface CustomerInfo {
  name: string;
  email: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  orderId: string;
  sessionId: string;
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  customerInfo: CustomerInfo;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderRequest {
  sessionId: string;
  customerInfo: CustomerInfo;
}

export interface OrderResponse {
  order: Order;
}

export interface OrderStatusResponse {
  orderId: string;
  status: OrderStatus;
  updatedAt: string;
}