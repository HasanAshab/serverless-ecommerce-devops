export interface CartItem {
  productId: string;
  quantity: number;
  price: number;          // Price at time of adding
  name: string;           // Cached for display
}

export interface Cart {
  sessionId: string;
  items: CartItem[];
  totalAmount: number;     // In cents
  createdAt: string;
  updatedAt: string;
  ttl: number;
}

export interface AddToCartRequest {
  productId: string;
  quantity: number;
}

export interface UpdateCartItemRequest {
  productId: string;
  quantity: number;
}

export interface CartResponse {
  cart: Cart;
}

export interface RemoveCartItemResponse {
  success: boolean;
  cart: Cart;
}