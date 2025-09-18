/**
 * Order Status enum
 */
const OrderStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED'
};

/**
 * Customer Info data model
 */
class CustomerInfo {
  constructor(data) {
    this.name = data.name;
    this.email = data.email;
    this.address = {
      street: data.address.street,
      city: data.address.city,
      state: data.address.state,
      zipCode: data.address.zipCode
    };
  }

  /**
   * Validate customer info
   */
  static validate(data) {
    const errors = [];

    if (!data.name || typeof data.name !== 'string' || data.name.length > 100) {
      errors.push('Name is required and must be less than 100 characters');
    }

    if (!data.email || typeof data.email !== 'string' || !data.email.includes('@')) {
      errors.push('Valid email is required');
    }

    if (!data.address || typeof data.address !== 'object') {
      errors.push('Address is required');
    } else {
      if (!data.address.street || typeof data.address.street !== 'string') {
        errors.push('Street address is required');
      }
      if (!data.address.city || typeof data.address.city !== 'string') {
        errors.push('City is required');
      }
      if (!data.address.state || typeof data.address.state !== 'string') {
        errors.push('State is required');
      }
      if (!data.address.zipCode || !/^\d{5}(-\d{4})?$/.test(data.address.zipCode)) {
        errors.push('Valid ZIP code is required');
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

/**
 * Order Item data model
 */
class OrderItem {
  constructor(data) {
    this.productId = data.productId;
    this.name = data.name;
    this.price = Number(data.price);
    this.quantity = Number(data.quantity);
  }

  /**
   * Validate order item
   */
  static validate(data) {
    const errors = [];

    if (!data.productId || typeof data.productId !== 'string') {
      errors.push('Product ID is required');
    }

    if (!data.name || typeof data.name !== 'string') {
      errors.push('Product name is required');
    }

    if (!data.price || typeof data.price !== 'number' || data.price <= 0) {
      errors.push('Price must be a positive number');
    }

    if (!data.quantity || typeof data.quantity !== 'number' || data.quantity <= 0) {
      errors.push('Quantity must be a positive number');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

/**
 * Order data model
 */
class Order {
  constructor(data) {
    this.orderId = data.orderId || this.generateOrderId();
    this.sessionId = data.sessionId;
    this.status = data.status || OrderStatus.PENDING;
    this.items = (data.items || []).map(item => new OrderItem(item));
    this.totalAmount = Number(data.totalAmount || 0);
    this.customerInfo = new CustomerInfo(data.customerInfo);
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  /**
   * Generate unique order ID
   */
  generateOrderId() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    return `order_${timestamp}_${random}`;
  }

  /**
   * Calculate total amount from items
   */
  calculateTotal() {
    this.totalAmount = this.items.reduce((total, item) => {
      return total + (item.price * item.quantity);
    }, 0);
    return this.totalAmount;
  }

  /**
   * Update order status
   */
  updateStatus(newStatus) {
    if (Object.values(OrderStatus).includes(newStatus)) {
      this.status = newStatus;
      this.updatedAt = new Date().toISOString();
    }
  }

  /**
   * Convert to DynamoDB item format
   */
  toDynamoDbItem() {
    return {
      orderId: { S: this.orderId },
      sessionId: { S: this.sessionId },
      status: { S: this.status },
      items: {
        L: this.items.map(item => ({
          M: {
            productId: { S: item.productId },
            name: { S: item.name },
            price: { N: item.price.toString() },
            quantity: { N: item.quantity.toString() }
          }
        }))
      },
      totalAmount: { N: this.totalAmount.toString() },
      customerInfo: {
        M: {
          name: { S: this.customerInfo.name },
          email: { S: this.customerInfo.email },
          address: {
            M: {
              street: { S: this.customerInfo.address.street },
              city: { S: this.customerInfo.address.city },
              state: { S: this.customerInfo.address.state },
              zipCode: { S: this.customerInfo.address.zipCode }
            }
          }
        }
      },
      createdAt: { S: this.createdAt },
      updatedAt: { S: this.updatedAt }
    };
  }

  /**
   * Create from DynamoDB item
   */
  static fromDynamoDbItem(item) {
    const items = item.items?.L?.map(listItem => ({
      productId: listItem.M.productId.S,
      name: listItem.M.name.S,
      price: Number(listItem.M.price.N),
      quantity: Number(listItem.M.quantity.N)
    })) || [];

    const customerInfo = {
      name: item.customerInfo.M.name.S,
      email: item.customerInfo.M.email.S,
      address: {
        street: item.customerInfo.M.address.M.street.S,
        city: item.customerInfo.M.address.M.city.S,
        state: item.customerInfo.M.address.M.state.S,
        zipCode: item.customerInfo.M.address.M.zipCode.S
      }
    };

    return new Order({
      orderId: item.orderId?.S || item.orderId,
      sessionId: item.sessionId?.S || item.sessionId,
      status: item.status?.S || item.status,
      items,
      totalAmount: Number(item.totalAmount?.N || item.totalAmount),
      customerInfo,
      createdAt: item.createdAt?.S || item.createdAt,
      updatedAt: item.updatedAt?.S || item.updatedAt
    });
  }

  /**
   * Validate order data
   */
  static validate(data) {
    const errors = [];

    if (!data.sessionId || typeof data.sessionId !== 'string') {
      errors.push('Session ID is required');
    }

    if (!Array.isArray(data.items) || data.items.length === 0) {
      errors.push('Order must have at least one item');
    } else {
      data.items.forEach((item, index) => {
        const itemValidation = OrderItem.validate(item);
        if (!itemValidation.isValid) {
          errors.push(`Item ${index}: ${itemValidation.errors.join(', ')}`);
        }
      });
    }

    if (!data.customerInfo) {
      errors.push('Customer information is required');
    } else {
      const customerValidation = CustomerInfo.validate(data.customerInfo);
      if (!customerValidation.isValid) {
        errors.push(`Customer info: ${customerValidation.errors.join(', ')}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

module.exports = { Order, OrderItem, CustomerInfo, OrderStatus };