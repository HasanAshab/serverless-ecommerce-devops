/**
 * Product data model
 */
class Product {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.description = data.description;
    this.price = Number(data.price); // In cents
    this.category = data.category;
    this.imageUrl = data.imageUrl;
    this.inStock = Boolean(data.inStock);
    this.createdAt = data.createdAt || new Date().toISOString();
    this.updatedAt = data.updatedAt || new Date().toISOString();
  }

  /**
   * Convert to DynamoDB item format
   */
  toDynamoDbItem() {
    return {
      id: { S: this.id },
      name: { S: this.name },
      description: { S: this.description },
      price: { N: this.price.toString() },
      category: { S: this.category },
      imageUrl: { S: this.imageUrl },
      inStock: { BOOL: this.inStock },
      createdAt: { S: this.createdAt },
      updatedAt: { S: this.updatedAt }
    };
  }

  /**
   * Create from DynamoDB item
   */
  static fromDynamoDbItem(item) {
    return new Product({
      id: item.id?.S || item.id,
      name: item.name?.S || item.name,
      description: item.description?.S || item.description,
      price: Number(item.price?.N || item.price),
      category: item.category?.S || item.category,
      imageUrl: item.imageUrl?.S || item.imageUrl,
      inStock: Boolean(item.inStock?.BOOL ?? item.inStock),
      createdAt: item.createdAt?.S || item.createdAt,
      updatedAt: item.updatedAt?.S || item.updatedAt
    });
  }

  /**
   * Validate product data
   */
  static validate(data) {
    const errors = [];

    if (!data.id || typeof data.id !== 'string') {
      errors.push('Product ID is required and must be a string');
    }

    if (!data.name || typeof data.name !== 'string' || data.name.length > 200) {
      errors.push('Product name is required and must be less than 200 characters');
    }

    if (!data.description || typeof data.description !== 'string' || data.description.length > 1000) {
      errors.push('Product description is required and must be less than 1000 characters');
    }

    if (!data.price || typeof data.price !== 'number' || data.price <= 0) {
      errors.push('Product price is required and must be a positive number');
    }

    if (!data.category || typeof data.category !== 'string') {
      errors.push('Product category is required');
    }

    if (!data.imageUrl || typeof data.imageUrl !== 'string') {
      errors.push('Product image URL is required');
    }

    if (typeof data.inStock !== 'boolean') {
      errors.push('Product inStock must be a boolean');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

module.exports = { Product };