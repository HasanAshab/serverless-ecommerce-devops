import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, BatchWriteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';

/**
 * Utility functions for data seeding operations
 */

/**
 * Create a configured DynamoDB document client
 */
export function createDynamoDBClient(region = 'us-east-1') {
  const client = new DynamoDBClient({ region });
  return DynamoDBDocumentClient.from(client);
}

/**
 * Validate product data structure
 */
export function validateProductData(products) {
  const requiredFields = ['id', 'name', 'description', 'price', 'category', 'imageUrl', 'inStock'];
  
  for (const [index, product] of products.entries()) {
    for (const field of requiredFields) {
      if (!(field in product)) {
        throw new Error(`Product at index ${index} is missing required field: ${field}`);
      }
    }
    
    // Validate data types
    if (typeof product.price !== 'number' || product.price < 0) {
      throw new Error(`Product at index ${index} has invalid price: ${product.price}`);
    }
    
    if (typeof product.inStock !== 'boolean') {
      throw new Error(`Product at index ${index} has invalid inStock value: ${product.inStock}`);
    }
    
    // Validate category
    const validCategories = ['electronics', 'clothing', 'books'];
    if (!validCategories.includes(product.category)) {
      throw new Error(`Product at index ${index} has invalid category: ${product.category}. Must be one of: ${validCategories.join(', ')}`);
    }
  }
  
  return true;
}

/**
 * Batch write products to DynamoDB with proper error handling
 */
export async function batchWriteProducts(docClient, tableName, products, options = {}) {
  const { batchSize = 25, retryAttempts = 3 } = options;
  
  // Validate products before writing
  validateProductData(products);
  
  const batches = [];
  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize);
    batches.push(batch);
  }
  
  const results = [];
  
  for (const [index, batch] of batches.entries()) {
    console.log(`Processing batch ${index + 1}/${batches.length} with ${batch.length} items`);
    
    const putRequests = batch.map(product => ({
      PutRequest: {
        Item: {
          ...product,
          createdAt: product.createdAt || new Date().toISOString(),
          updatedAt: product.updatedAt || new Date().toISOString()
        }
      }
    }));
    
    let attempt = 0;
    let success = false;
    
    while (attempt < retryAttempts && !success) {
      try {
        const command = new BatchWriteCommand({
          RequestItems: {
            [tableName]: putRequests
          }
        });
        
        const result = await docClient.send(command);
        
        // Handle unprocessed items
        if (result.UnprocessedItems && Object.keys(result.UnprocessedItems).length > 0) {
          console.warn(`Batch ${index + 1} has unprocessed items:`, result.UnprocessedItems);
          // In a production system, you might want to retry unprocessed items
        }
        
        results.push({
          batchIndex: index,
          itemsProcessed: batch.length,
          unprocessedItems: result.UnprocessedItems || {}
        });
        
        success = true;
        console.log(`Batch ${index + 1} written successfully`);
        
      } catch (error) {
        attempt++;
        console.error(`Batch ${index + 1} attempt ${attempt} failed:`, error.message);
        
        if (attempt >= retryAttempts) {
          throw new Error(`Failed to write batch ${index + 1} after ${retryAttempts} attempts: ${error.message}`);
        }
        
        // Exponential backoff
        const delay = Math.pow(2, attempt) * 1000;
        console.log(`Retrying batch ${index + 1} in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  return results;
}

/**
 * Get product statistics from the table
 */
export async function getProductStats(docClient, tableName) {
  try {
    const command = new ScanCommand({
      TableName: tableName,
      ProjectionExpression: 'category, inStock, price'
    });
    
    const result = await docClient.send(command);
    const products = result.Items || [];
    
    const stats = {
      totalProducts: products.length,
      byCategory: {},
      inStock: 0,
      outOfStock: 0,
      averagePrice: 0,
      priceRange: { min: Infinity, max: 0 }
    };
    
    let totalPrice = 0;
    
    for (const product of products) {
      // Category stats
      stats.byCategory[product.category] = (stats.byCategory[product.category] || 0) + 1;
      
      // Stock stats
      if (product.inStock) {
        stats.inStock++;
      } else {
        stats.outOfStock++;
      }
      
      // Price stats
      totalPrice += product.price;
      stats.priceRange.min = Math.min(stats.priceRange.min, product.price);
      stats.priceRange.max = Math.max(stats.priceRange.max, product.price);
    }
    
    if (products.length > 0) {
      stats.averagePrice = Math.round(totalPrice / products.length);
    }
    
    if (stats.priceRange.min === Infinity) {
      stats.priceRange.min = 0;
    }
    
    return stats;
    
  } catch (error) {
    console.error('Error getting product stats:', error);
    throw error;
  }
}

/**
 * Clear all products from the table
 */
export async function clearAllProducts(docClient, tableName, options = {}) {
  const { batchSize = 25 } = options;
  
  try {
    // Get all product IDs
    const scanCommand = new ScanCommand({
      TableName: tableName,
      ProjectionExpression: 'id'
    });
    
    const result = await docClient.send(scanCommand);
    const items = result.Items || [];
    
    if (items.length === 0) {
      console.log('No products to clear');
      return { deletedCount: 0 };
    }
    
    console.log(`Clearing ${items.length} products...`);
    
    // Delete in batches
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
      const batch = items.slice(i, i + batchSize);
      batches.push(batch);
    }
    
    for (const [index, batch] of batches.entries()) {
      console.log(`Deleting batch ${index + 1}/${batches.length} with ${batch.length} items`);
      
      const deleteRequests = batch.map(item => ({
        DeleteRequest: {
          Key: { id: item.id }
        }
      }));
      
      const command = new BatchWriteCommand({
        RequestItems: {
          [tableName]: deleteRequests
        }
      });
      
      await docClient.send(command);
    }
    
    console.log(`Successfully cleared ${items.length} products`);
    return { deletedCount: items.length };
    
  } catch (error) {
    console.error('Error clearing products:', error);
    throw error;
  }
}