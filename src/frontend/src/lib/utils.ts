import { CartItem, OrderItem } from '@/types';

/**
 * Format price for display (cents to dollars)
 */
export function formatPrice(priceInCents: number): string {
  return (priceInCents / 100).toFixed(2);
}

/**
 * Parse price from display format (dollars to cents)
 */
export function parsePrice(priceString: string): number {
  return Math.round(parseFloat(priceString) * 100);
}

/**
 * Calculate cart total amount
 */
export function calculateCartTotal(items: CartItem[]): number {
  return items.reduce((total, item) => total + (item.price * item.quantity), 0);
}

/**
 * Generate session ID for cart management
 */
export function generateSessionId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  return `session_${timestamp}_${random}`;
}

/**
 * Get session ID from localStorage or generate new one
 */
export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return generateSessionId();
  
  let sessionId = localStorage.getItem('ecommerce_session_id');
  if (!sessionId) {
    sessionId = generateSessionId();
    localStorage.setItem('ecommerce_session_id', sessionId);
  }
  return sessionId;
}

/**
 * Convert cart items to order items
 */
export function convertCartItemsToOrderItems(cartItems: CartItem[]): OrderItem[] {
  return cartItems.map(item => ({
    productId: item.productId,
    name: item.name,
    price: item.price,
    quantity: item.quantity
  }));
}

/**
 * Format date for display
 */
export function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Debounce function for search inputs
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Generate a unique request ID
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}