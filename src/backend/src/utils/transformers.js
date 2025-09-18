/**
 * Transform DynamoDB response to clean JSON
 */
function transformDynamoDbResponse(item) {
  if (!item) return null;
  
  const transformed = {};
  
  Object.keys(item).forEach(key => {
    const value = item[key];
    
    if (value.S !== undefined) {
      transformed[key] = value.S;
    } else if (value.N !== undefined) {
      transformed[key] = Number(value.N);
    } else if (value.BOOL !== undefined) {
      transformed[key] = value.BOOL;
    } else if (value.L !== undefined) {
      transformed[key] = value.L.map(transformDynamoDbResponse);
    } else if (value.M !== undefined) {
      transformed[key] = transformDynamoDbResponse(value.M);
    } else {
      transformed[key] = value;
    }
  });
  
  return transformed;
}

/**
 * Transform regular object to DynamoDB format
 */
function transformToDynamoDb(obj) {
  if (obj === null || obj === undefined) return null;
  
  const transformed = {};
  
  Object.keys(obj).forEach(key => {
    const value = obj[key];
    
    if (typeof value === 'string') {
      transformed[key] = { S: value };
    } else if (typeof value === 'number') {
      transformed[key] = { N: value.toString() };
    } else if (typeof value === 'boolean') {
      transformed[key] = { BOOL: value };
    } else if (Array.isArray(value)) {
      transformed[key] = { L: value.map(transformToDynamoDb) };
    } else if (typeof value === 'object' && value !== null) {
      transformed[key] = { M: transformToDynamoDb(value) };
    }
  });
  
  return transformed;
}

/**
 * Format price for display (cents to dollars)
 */
function formatPrice(priceInCents) {
  return (priceInCents / 100).toFixed(2);
}

/**
 * Parse price from display format (dollars to cents)
 */
function parsePrice(priceString) {
  return Math.round(parseFloat(priceString) * 100);
}

/**
 * Calculate cart total amount
 */
function calculateCartTotal(items) {
  return items.reduce((total, item) => {
    return total + (item.price * item.quantity);
  }, 0);
}

/**
 * Generate TTL timestamp (24 hours from now)
 */
function generateCartTTL() {
  return Math.floor(Date.now() / 1000) + (24 * 60 * 60);
}

/**
 * Generate unique order ID
 */
function generateOrderId() {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  return `order_${timestamp}_${random}`;
}

/**
 * Generate session ID
 */
function generateSessionId() {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  return `session_${timestamp}_${random}`;
}

/**
 * Convert cart items to order items
 */
function convertCartItemsToOrderItems(cartItems) {
  return cartItems.map(item => ({
    productId: item.productId,
    name: item.name,
    price: item.price,
    quantity: item.quantity
  }));
}

/**
 * Sanitize user input
 */
function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .substring(0, 1000); // Limit length
}

/**
 * Validate email format
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate ZIP code format
 */
function isValidZipCode(zipCode) {
  const zipRegex = /^\d{5}(-\d{4})?$/;
  return zipRegex.test(zipCode);
}

module.exports = {
  transformDynamoDbResponse,
  transformToDynamoDb,
  formatPrice,
  parsePrice,
  calculateCartTotal,
  generateCartTTL,
  generateOrderId,
  generateSessionId,
  convertCartItemsToOrderItems,
  sanitizeInput,
  isValidEmail,
  isValidZipCode
};