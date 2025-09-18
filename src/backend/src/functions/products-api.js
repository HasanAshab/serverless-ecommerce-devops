const { DynamoDBClient, GetItemCommand, ScanCommand, QueryCommand } = require('@aws-sdk/client-dynamodb');
const { Product } = require('../types/product');
const { 
  createApiResponse, 
  createErrorResponse, 
  validatePathParams, 
  validateQueryParams,
  generateRequestId 
} = require('../utils');

// Initialize DynamoDB client with optimized configuration
const dynamoClient = new DynamoDBClient({ 
  region: process.env.AWS_REGION || 'us-east-1',
  maxAttempts: 3,
  retryMode: 'adaptive'
});

// Performance monitoring
const performanceMetrics = {
  logQueryPerformance: (operation, startTime, itemCount = 0) => {
    const duration = Date.now() - startTime;
    console.log(`[PERFORMANCE] ${operation}: ${duration}ms, items: ${itemCount}`);
    
    // Log slow queries
    if (duration > 1000) {
      console.warn(`[SLOW_QUERY] ${operation} took ${duration}ms`);
    }
    
    return duration;
  },
  
  logCacheHit: (key) => {
    console.log(`[CACHE_HIT] ${key}`);
  },
  
  logCacheMiss: (key) => {
    console.log(`[CACHE_MISS] ${key}`);
  }
};

// Environment variables
const PRODUCTS_TABLE = process.env.PRODUCTS_TABLE_NAME || 'products';

/**
 * Main Lambda handler for Products API
 */
exports.handler = async (event) => {
  const requestId = generateRequestId();
  
  try {
    console.log('Products API Request:', JSON.stringify(event, null, 2));
    
    const { httpMethod, pathParameters, queryStringParameters } = event;
    const path = event.resource || event.path;
    
    // Route requests based on HTTP method and path
    if (httpMethod === 'GET') {
      if (path === '/products' || path === '/api/products') {
        return await handleGetProducts(queryStringParameters, requestId);
      } else if (path === '/products/{id}' || path === '/api/products/{id}') {
        return await handleGetProductById(pathParameters, requestId);
      }
    }
    
    // Method not allowed
    return {
      statusCode: 405,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
        'Access-Control-Allow-Methods': 'GET,OPTIONS'
      },
      body: JSON.stringify(createErrorResponse(
        'METHOD_NOT_ALLOWED',
        `Method ${httpMethod} not allowed for this endpoint`,
        null,
        requestId
      ))
    };
    
  } catch (error) {
    console.error('Unhandled error in Products API:', error);
    
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify(createErrorResponse(
        'INTERNAL_SERVER_ERROR',
        'An unexpected error occurred',
        error.message,
        requestId
      ))
    };
  }
};

/**
 * Handle GET /products - List products with pagination and filtering
 */
async function handleGetProducts(queryParams = {}, requestId) {
  const startTime = Date.now();
  
  try {
    // Validate and parse query parameters
    const validationResult = validateQueryParams(queryParams, {
      limit: (value) => {
        const num = parseInt(value, 10);
        if (isNaN(num) || num < 1 || num > 100) {
          throw new Error('must be a number between 1 and 100');
        }
        return num;
      },
      category: (value) => {
        if (typeof value !== 'string' || value.length > 50) {
          throw new Error('must be a string with max 50 characters');
        }
        return value.toLowerCase();
      },
      inStock: (value) => {
        if (value !== 'true' && value !== 'false') {
          throw new Error('must be "true" or "false"');
        }
        return value === 'true';
      },
      lastEvaluatedKey: (value) => {
        try {
          return JSON.parse(decodeURIComponent(value));
        } catch (error) {
          throw new Error('must be a valid encoded JSON object');
        }
      }
    }, requestId);
    
    if (validationResult.error) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(validationResult.error)
      };
    }
    
    const { limit = 20, category, inStock, lastEvaluatedKey } = validationResult.data;
    
    // Optimize query strategy based on filters
    let result;
    let operation;
    
    if (category && !inStock) {
      // Use GSI for category-based queries (more efficient than scan with filter)
      operation = 'QueryByCategory';
      const params = {
        TableName: PRODUCTS_TABLE,
        IndexName: 'category-createdAt-index', // Assuming this GSI exists
        KeyConditionExpression: '#category = :category',
        ExpressionAttributeNames: {
          '#category': 'category'
        },
        ExpressionAttributeValues: {
          ':category': { S: category }
        },
        Limit: limit,
        ScanIndexForward: false // Get newest first
      };
      
      if (lastEvaluatedKey) {
        params.ExclusiveStartKey = lastEvaluatedKey;
      }
      
      const command = new QueryCommand(params);
      result = await dynamoClient.send(command);
    } else {
      // Use scan for other cases
      operation = 'ScanProducts';
      const params = {
        TableName: PRODUCTS_TABLE,
        Limit: limit,
        // Use parallel scan for better performance on large tables
        Segment: 0,
        TotalSegments: 1
      };
      
      // Add pagination
      if (lastEvaluatedKey) {
        params.ExclusiveStartKey = lastEvaluatedKey;
      }
      
      // Add filtering
      if (category || inStock !== undefined) {
        params.FilterExpression = [];
        params.ExpressionAttributeNames = {};
        params.ExpressionAttributeValues = {};
        
        if (category) {
          params.FilterExpression.push('#category = :category');
          params.ExpressionAttributeNames['#category'] = 'category';
          params.ExpressionAttributeValues[':category'] = { S: category };
        }
        
        if (inStock !== undefined) {
          params.FilterExpression.push('#inStock = :inStock');
          params.ExpressionAttributeNames['#inStock'] = 'inStock';
          params.ExpressionAttributeValues[':inStock'] = { BOOL: inStock };
        }
        
        params.FilterExpression = params.FilterExpression.join(' AND ');
      }
      
      const command = new ScanCommand(params);
      result = await dynamoClient.send(command);
    }
    
    // Transform products
    const products = result.Items ? result.Items.map(item => Product.fromDynamoDbItem(item)) : [];
    
    // Log performance metrics
    const duration = performanceMetrics.logQueryPerformance(operation, startTime, products.length);
    
    // Prepare response with performance metadata
    const responseData = {
      products,
      pagination: {
        limit,
        count: products.length,
        hasMore: !!result.LastEvaluatedKey
      },
      _metadata: {
        queryDuration: duration,
        operation,
        scannedCount: result.ScannedCount || 0,
        consumedCapacity: result.ConsumedCapacity
      }
    };
    
    // Add next page token if there are more items
    if (result.LastEvaluatedKey) {
      responseData.pagination.nextPageToken = encodeURIComponent(JSON.stringify(result.LastEvaluatedKey));
    }
    
    return {
      statusCode: 200,
      headers: getResponseHeaders('product-list'),
      body: JSON.stringify(createApiResponse(responseData, requestId))
    };
    
  } catch (error) {
    console.error('Error in handleGetProducts:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'DATABASE_ERROR',
        'Failed to retrieve products',
        error.message,
        requestId
      ))
    };
  }
}

/**
 * Handle GET /products/{id} - Get product by ID
 */
async function handleGetProductById(pathParams, requestId) {
  const startTime = Date.now();
  
  try {
    // Validate path parameters
    const validationResult = validatePathParams(pathParams, ['id'], requestId);
    
    if (validationResult.error) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(validationResult.error)
      };
    }
    
    const { id } = validationResult.data;
    
    // Validate product ID format
    if (!id || typeof id !== 'string' || id.length > 50) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'INVALID_PRODUCT_ID',
          'Product ID must be a non-empty string with max 50 characters',
          null,
          requestId
        ))
      };
    }
    
    // Get product from DynamoDB with optimized read
    const params = {
      TableName: PRODUCTS_TABLE,
      Key: {
        id: { S: id }
      },
      // Use consistent read only if necessary (eventually consistent is faster)
      ConsistentRead: false,
      // Project only needed attributes for better performance
      ProjectionExpression: 'id, #name, description, price, category, imageUrl, inStock, createdAt, updatedAt',
      ExpressionAttributeNames: {
        '#name': 'name' // 'name' is a reserved keyword
      }
    };
    
    const command = new GetItemCommand(params);
    const result = await dynamoClient.send(command);
    
    // Check if product exists
    if (!result.Item) {
      return {
        statusCode: 404,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'PRODUCT_NOT_FOUND',
          `Product with ID '${id}' not found`,
          null,
          requestId
        ))
      };
    }
    
    // Transform and return product
    const product = Product.fromDynamoDbItem(result.Item);
    
    // Log performance metrics
    const duration = performanceMetrics.logQueryPerformance('GetProductById', startTime, 1);
    
    const responseData = {
      product,
      _metadata: {
        queryDuration: duration,
        operation: 'GetProductById',
        consumedCapacity: result.ConsumedCapacity
      }
    };
    
    return {
      statusCode: 200,
      headers: getResponseHeaders('product-detail'),
      body: JSON.stringify(createApiResponse(responseData, requestId))
    };
    
  } catch (error) {
    console.error('Error in handleGetProductById:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'DATABASE_ERROR',
        'Failed to retrieve product',
        error.message,
        requestId
      ))
    };
  }
}

/**
 * Get standard response headers with optimized caching
 */
function getResponseHeaders(cacheType = 'default') {
  const baseHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
  };

  // Different caching strategies based on endpoint
  switch (cacheType) {
    case 'product-list':
      return {
        ...baseHeaders,
        'Cache-Control': 'public, max-age=1800, s-maxage=3600', // 30 min client, 1 hour CDN
        'ETag': generateETag('products-list'),
        'Vary': 'Accept-Encoding'
      };
    case 'product-detail':
      return {
        ...baseHeaders,
        'Cache-Control': 'public, max-age=3600, s-maxage=7200', // 1 hour client, 2 hours CDN
        'ETag': generateETag('product-detail'),
        'Vary': 'Accept-Encoding'
      };
    default:
      return {
        ...baseHeaders,
        'Cache-Control': 'public, max-age=300' // 5 minutes default
      };
  }
}

/**
 * Generate ETag for caching
 */
function generateETag(type) {
  const timestamp = Math.floor(Date.now() / (1000 * 60 * 30)); // Change every 30 minutes
  return `"${type}-${timestamp}"`;
}