const { DynamoDBClient, GetItemCommand, PutItemCommand, DeleteItemCommand } = require('@aws-sdk/client-dynamodb');
const { Cart } = require('../types/cart');
const { 
  createApiResponse, 
  createErrorResponse, 
  validatePathParams, 
  parseJsonBody,
  generateRequestId 
} = require('../utils');

// Initialize DynamoDB client
const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });

// Environment variables
const CART_TABLE = process.env.CART_TABLE_NAME || 'cart';

/**
 * Main Lambda handler for Cart API
 */
exports.handler = async (event) => {
  const requestId = generateRequestId();
  
  try {
    console.log('Cart API Request:', JSON.stringify(event, null, 2));
    
    const { httpMethod, pathParameters, body } = event;
    const path = event.resource || event.path;
    
    // Route requests based on HTTP method and path
    if (httpMethod === 'POST' && (path === '/cart' || path === '/api/cart')) {
      return await handleAddToCart(body, requestId);
    } else if (httpMethod === 'GET' && (path === '/cart/{sessionId}' || path === '/api/cart/{sessionId}')) {
      return await handleGetCart(pathParameters, requestId);
    } else if (httpMethod === 'DELETE' && (path === '/cart/{sessionId}/items/{productId}' || path === '/api/cart/{sessionId}/items/{productId}')) {
      return await handleRemoveFromCart(pathParameters, requestId);
    } else if (httpMethod === 'OPTIONS') {
      return {
        statusCode: 200,
        headers: getResponseHeaders(),
        body: ''
      };
    }
    
    // Method not allowed
    return {
      statusCode: 405,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'METHOD_NOT_ALLOWED',
        `Method ${httpMethod} not allowed for this endpoint`,
        null,
        requestId
      ))
    };
    
  } catch (error) {
    console.error('Unhandled error in Cart API:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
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
 * Handle POST /cart - Add item to cart or update quantity
 */
async function handleAddToCart(requestBody, requestId) {
  try {
    // Parse and validate request body
    const bodyResult = parseJsonBody(requestBody, requestId);
    if (bodyResult.error) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(bodyResult.error)
      };
    }
    
    const { sessionId, productId, name, price, quantity = 1 } = bodyResult.data;
    
    // Validate required fields
    if (!sessionId) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'MISSING_SESSION_ID',
          'Session ID is required',
          null,
          requestId
        ))
      };
    }
    
    // Validate session ID
    const sessionValidation = Cart.validateSessionId(sessionId);
    if (!sessionValidation.isValid) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'INVALID_SESSION_ID',
          sessionValidation.errors.join(', '),
          sessionValidation.errors,
          requestId
        ))
      };
    }
    
    // Validate cart item data
    const itemValidation = Cart.validateCartItem({ productId, name, price, quantity });
    if (!itemValidation.isValid) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'INVALID_CART_ITEM',
          itemValidation.errors.join(', '),
          itemValidation.errors,
          requestId
        ))
      };
    }
    
    // Get existing cart or create new one
    let cart;
    try {
      const getParams = {
        TableName: CART_TABLE,
        Key: {
          sessionId: { S: sessionId }
        }
      };
      
      const getCommand = new GetItemCommand(getParams);
      const result = await dynamoClient.send(getCommand);
      
      if (result.Item) {
        cart = Cart.fromDynamoDbItem(result.Item);
      } else {
        cart = new Cart({ sessionId });
      }
    } catch (error) {
      console.error('Error retrieving cart:', error);
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to retrieve cart',
          error.message,
          requestId
        ))
      };
    }
    
    // Add item to cart
    cart.addItem(productId, name, price, quantity);
    
    // Save updated cart
    try {
      const putParams = {
        TableName: CART_TABLE,
        Item: cart.toDynamoDbItem()
      };
      
      const putCommand = new PutItemCommand(putParams);
      await dynamoClient.send(putCommand);
    } catch (error) {
      console.error('Error saving cart:', error);
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to save cart',
          error.message,
          requestId
        ))
      };
    }
    
    // Return updated cart summary
    return {
      statusCode: 200,
      headers: getResponseHeaders(),
      body: JSON.stringify(createApiResponse({
        cart: cart.getSummary(),
        message: 'Item added to cart successfully'
      }, requestId))
    };
    
  } catch (error) {
    console.error('Error in handleAddToCart:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'INTERNAL_ERROR',
        'Failed to add item to cart',
        error.message,
        requestId
      ))
    };
  }
}

/**
 * Handle GET /cart/{sessionId} - Get cart contents
 */
async function handleGetCart(pathParams, requestId) {
  try {
    // Validate path parameters
    const validationResult = validatePathParams(pathParams, ['sessionId'], requestId);
    
    if (validationResult.error) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(validationResult.error)
      };
    }
    
    const { sessionId } = validationResult.data;
    
    // Validate session ID format
    const sessionValidation = Cart.validateSessionId(sessionId);
    if (!sessionValidation.isValid) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'INVALID_SESSION_ID',
          sessionValidation.errors.join(', '),
          sessionValidation.errors,
          requestId
        ))
      };
    }
    
    // Get cart from DynamoDB
    try {
      const params = {
        TableName: CART_TABLE,
        Key: {
          sessionId: { S: sessionId }
        }
      };
      
      const command = new GetItemCommand(params);
      const result = await dynamoClient.send(command);
      
      // Return empty cart if not found
      if (!result.Item) {
        const emptyCart = new Cart({ sessionId });
        return {
          statusCode: 200,
          headers: getResponseHeaders(),
          body: JSON.stringify(createApiResponse({
            cart: emptyCart.getSummary()
          }, requestId))
        };
      }
      
      // Transform and return cart
      const cart = Cart.fromDynamoDbItem(result.Item);
      
      return {
        statusCode: 200,
        headers: getResponseHeaders(),
        body: JSON.stringify(createApiResponse({
          cart: cart.getSummary()
        }, requestId))
      };
      
    } catch (error) {
      console.error('Error retrieving cart:', error);
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to retrieve cart',
          error.message,
          requestId
        ))
      };
    }
    
  } catch (error) {
    console.error('Error in handleGetCart:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'INTERNAL_ERROR',
        'Failed to retrieve cart',
        error.message,
        requestId
      ))
    };
  }
}

/**
 * Handle DELETE /cart/{sessionId}/items/{productId} - Remove item from cart
 */
async function handleRemoveFromCart(pathParams, requestId) {
  try {
    // Validate path parameters
    const validationResult = validatePathParams(pathParams, ['sessionId', 'productId'], requestId);
    
    if (validationResult.error) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(validationResult.error)
      };
    }
    
    const { sessionId, productId } = validationResult.data;
    
    // Validate session ID format
    const sessionValidation = Cart.validateSessionId(sessionId);
    if (!sessionValidation.isValid) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'INVALID_SESSION_ID',
          sessionValidation.errors.join(', '),
          sessionValidation.errors,
          requestId
        ))
      };
    }
    
    // Validate product ID
    if (!productId || typeof productId !== 'string' || productId.length > 50) {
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
    
    // Get existing cart
    let cart;
    try {
      const getParams = {
        TableName: CART_TABLE,
        Key: {
          sessionId: { S: sessionId }
        }
      };
      
      const getCommand = new GetItemCommand(getParams);
      const result = await dynamoClient.send(getCommand);
      
      if (!result.Item) {
        return {
          statusCode: 404,
          headers: getResponseHeaders(),
          body: JSON.stringify(createErrorResponse(
            'CART_NOT_FOUND',
            `Cart not found for session '${sessionId}'`,
            null,
            requestId
          ))
        };
      }
      
      cart = Cart.fromDynamoDbItem(result.Item);
    } catch (error) {
      console.error('Error retrieving cart:', error);
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to retrieve cart',
          error.message,
          requestId
        ))
      };
    }
    
    // Check if item exists in cart
    const itemExists = cart.items.some(item => item.productId === productId);
    if (!itemExists) {
      return {
        statusCode: 404,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'ITEM_NOT_FOUND',
          `Product '${productId}' not found in cart`,
          null,
          requestId
        ))
      };
    }
    
    // Remove item from cart
    cart.removeItem(productId);
    
    // Save updated cart or delete if empty
    try {
      if (cart.items.length === 0) {
        // Delete empty cart
        const deleteParams = {
          TableName: CART_TABLE,
          Key: {
            sessionId: { S: sessionId }
          }
        };
        
        const deleteCommand = new DeleteItemCommand(deleteParams);
        await dynamoClient.send(deleteCommand);
      } else {
        // Update cart
        const putParams = {
          TableName: CART_TABLE,
          Item: cart.toDynamoDbItem()
        };
        
        const putCommand = new PutItemCommand(putParams);
        await dynamoClient.send(putCommand);
      }
    } catch (error) {
      console.error('Error updating cart:', error);
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to update cart',
          error.message,
          requestId
        ))
      };
    }
    
    // Return updated cart summary
    return {
      statusCode: 200,
      headers: getResponseHeaders(),
      body: JSON.stringify(createApiResponse({
        cart: cart.getSummary(),
        message: 'Item removed from cart successfully'
      }, requestId))
    };
    
  } catch (error) {
    console.error('Error in handleRemoveFromCart:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'INTERNAL_ERROR',
        'Failed to remove item from cart',
        error.message,
        requestId
      ))
    };
  }
}

/**
 * Get standard response headers
 */
function getResponseHeaders() {
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Cache-Control': 'no-cache' // Cart data should not be cached
  };
}