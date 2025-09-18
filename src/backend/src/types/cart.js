/**
 * Cart data model
 */
class Cart {
  constructor(data) {
    this.sessionId = data.sessionId;
    this.items = data.items || [];
    this.totalAmount = data.totalAmount || 0;
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
    this.ttl = data.ttl || Math.floor(Date.now() / 1000) + (24 * 60 * 60); // 24 hours
  }

  /**
   * Convert to DynamoDB item format
   */
  toDynamoDbItem() {
    return {
      sessionId: { S: this.sessionId },
      items: { 
        L: this.items.map(item => ({
          M: {
            productId: { S: item.productId },
            quantity: { N: item.quantity.toString() },
            price: { N: item.price.toString() },
            name: { S: item.name }
          }
        }))
      },
      totalAmount: { N: this.totalAmount.toString() },
      createdAt: { S: this.createdAt },
      updatedAt: { S: this.updatedAt },
      ttl: { N: this.ttl.toString() }
    };
  }

  /**
   * Create from DynamoDB item
   */
  static fromDynamoDbItem(item) {
    const items = item.items?.L ? item.items.L.map(listItem => ({
      productId: listItem.M.productId?.S || listItem.M.productId,
      quantity: Number(listItem.M.quantity?.N || listItem.M.quantity),
      price: Number(listItem.M.price?.N || listItem.M.price),
      name: listItem.M.name?.S || listItem.M.name
    })) : [];

    return new Cart({
      sessionId: item.sessionId?.S || item.sessionId,
      items,
      totalAmount: Number(item.totalAmount?.N || item.totalAmount || 0),
      createdAt: item.createdAt?.S || item.createdAt,
      updatedAt: item.updatedAt?.S || item.updatedAt,
      ttl: Number(item.ttl?.N || item.ttl)
    });
  }

  /**
   * Add item to cart or update quantity if exists
   */
  addItem(productId, name, price, quantity = 1) {
    const existingItemIndex = this.items.findIndex(item => item.productId === productId);
    
    if (existingItemIndex >= 0) {
      // Update existing item quantity
      this.items[existingItemIndex].quantity += quantity;
    } else {
      // Add new item
      this.items.push({
        productId,
        name,
        price,
        quantity
      });
    }
    
    this.recalculateTotal();
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Remove item from cart
   */
  removeItem(productId) {
    this.items = this.items.filter(item => item.productId !== productId);
    this.recalculateTotal();
    this.updatedAt = new Date().toISOString();
  }

  /**
   * Update item quantity
   */
  updateItemQuantity(productId, quantity) {
    const itemIndex = this.items.findIndex(item => item.productId === productId);
    
    if (itemIndex >= 0) {
      if (quantity <= 0) {
        this.removeItem(productId);
      } else {
        this.items[itemIndex].quantity = quantity;
        this.recalculateTotal();
        this.updatedAt = new Date().toISOString();
      }
      return true;
    }
    
    return false;
  }

  /**
   * Recalculate total amount
   */
  recalculateTotal() {
    this.totalAmount = this.items.reduce((total, item) => {
      return total + (item.price * item.quantity);
    }, 0);
  }

  /**
   * Get cart summary
   */
  getSummary() {
    return {
      sessionId: this.sessionId,
      itemCount: this.items.length,
      totalItems: this.items.reduce((sum, item) => sum + item.quantity, 0),
      totalAmount: this.totalAmount,
      items: this.items
    };
  }

  /**
   * Validate cart item data
   */
  static validateCartItem(data) {
    const errors = [];

    if (!data.productId || typeof data.productId !== 'string') {
      errors.push('Product ID is required and must be a string');
    }

    if (!data.name || typeof data.name !== 'string' || data.name.length > 200) {
      errors.push('Product name is required and must be less than 200 characters');
    }

    if (!data.price || typeof data.price !== 'number' || data.price <= 0) {
      errors.push('Product price is required and must be a positive number');
    }

    if (!data.quantity || typeof data.quantity !== 'number' || data.quantity <= 0 || data.quantity > 100) {
      errors.push('Quantity is required and must be between 1 and 100');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Validate session ID format
   */
  static validateSessionId(sessionId) {
    if (!sessionId || typeof sessionId !== 'string' || sessionId.length > 100) {
      return {
        isValid: false,
        errors: ['Session ID is required and must be a string with max 100 characters']
      };
    }

    return {
      isValid: true,
      errors: []
    };
  }
}

module.exports = { Cart };