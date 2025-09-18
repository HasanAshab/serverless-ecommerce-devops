const { DynamoDBClient, GetItemCommand, PutItemCommand } = require('@aws-sdk/client-dynamodb');
const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');
const { Order, OrderStatus } = require('../types/order');
const { 
  createApiResponse, 
  createErrorResponse, 
  validatePathParams, 
  parseJsonBody,
  generateRequestId 
} = require('../utils');

// Initialize AWS clients
const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const sqsClient = new SQSClient({ region: process.env.AWS_REGION || 'us-east-1' });

// Environment variables
const ORDERS_TABLE = process.env.ORDERS_TABLE_NAME || 'orders';
const ORDER_QUEUE_URL = process.env.ORDER_QUEUE_URL;

/**
 * Main Lambda handler for Orders API
 */
exports.handler = async (event) => {
  const requestId = generateRequestId();
  
  try {
    console.log('Orders API Request:', JSON.stringify(event, null, 2));
    
    const { httpMethod, pathParameters, body } = event;
    const path = event.resource || event.path;
    
    // Route requests based on HTTP method and path
    if (httpMethod === 'POST' && (path === '/orders' || path === '/api/orders')) {
      return await handleCreateOrder(body, requestId);
    } else if (httpMethod === 'GET' && (path === '/orders/{orderId}' || path === '/api/orders/{orderId}')) {
      return await handleGetOrder(pathParameters, requestId);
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
    console.error('Unhandled error in Orders API:', error);
    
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
 * Handle POST /orders - Create new order
 */
async function handleCreateOrder(requestBody, requestId) {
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
    
    const orderData = bodyResult.data;
    
    // Validate order data
    const validation = Order.validate(orderData);
    if (!validation.isValid) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'VALIDATION_ERROR',
          validation.errors.join(', '),
          validation.errors,
          requestId
        ))
      };
    }
    
    // Create order instance
    const order = new Order(orderData);
    
    // Calculate total amount from items
    order.calculateTotal();
    
    // Save order to DynamoDB
    try {
      const putParams = {
        TableName: ORDERS_TABLE,
        Item: order.toDynamoDbItem(),
        ConditionExpression: 'attribute_not_exists(orderId)' // Prevent duplicate orders
      };
      
      const putCommand = new PutItemCommand(putParams);
      await dynamoClient.send(putCommand);
      
      console.log(`Order ${order.orderId} saved to DynamoDB`);
    } catch (error) {
      console.error('Error saving order to DynamoDB:', error);
      
      if (error.name === 'ConditionalCheckFailedException') {
        return {
          statusCode: 409,
          headers: getResponseHeaders(),
          body: JSON.stringify(createErrorResponse(
            'ORDER_ALREADY_EXISTS',
            `Order with ID ${order.orderId} already exists`,
            null,
            requestId
          ))
        };
      }
      
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to save order',
          error.message,
          requestId
        ))
      };
    }
    
    // Send order to SQS queue for processing
    if (ORDER_QUEUE_URL) {
      try {
        const messageBody = {
          orderId: order.orderId,
          sessionId: order.sessionId,
          totalAmount: order.totalAmount,
          itemCount: order.items.length,
          timestamp: order.createdAt
        };
        
        const sqsParams = {
          QueueUrl: ORDER_QUEUE_URL,
          MessageBody: JSON.stringify(messageBody),
          MessageAttributes: {
            orderId: {
              DataType: 'String',
              StringValue: order.orderId
            },
            sessionId: {
              DataType: 'String',
              StringValue: order.sessionId
            }
          }
        };
        
        const sqsCommand = new SendMessageCommand(sqsParams);
        const sqsResult = await sqsClient.send(sqsCommand);
        
        console.log(`Order ${order.orderId} sent to SQS queue:`, sqsResult.MessageId);
      } catch (error) {
        console.error('Error sending order to SQS:', error);
        
        // Don't fail the request if SQS fails, but log the error
        // The order is already saved, so we can process it later
        console.warn(`Order ${order.orderId} saved but failed to queue for processing`);
      }
    } else {
      console.warn('ORDER_QUEUE_URL not configured, skipping SQS message');
    }
    
    // Return order confirmation
    return {
      statusCode: 201,
      headers: getResponseHeaders(),
      body: JSON.stringify(createApiResponse({
        order: {
          orderId: order.orderId,
          status: order.status,
          totalAmount: order.totalAmount,
          itemCount: order.items.length,
          createdAt: order.createdAt
        },
        message: 'Order created successfully'
      }, requestId))
    };
    
  } catch (error) {
    console.error('Error in handleCreateOrder:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'INTERNAL_ERROR',
        'Failed to create order',
        error.message,
        requestId
      ))
    };
  }
}

/**
 * Handle GET /orders/{orderId} - Get order status
 */
async function handleGetOrder(pathParams, requestId) {
  try {
    // Validate path parameters
    const validationResult = validatePathParams(pathParams, ['orderId'], requestId);
    
    if (validationResult.error) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(validationResult.error)
      };
    }
    
    const { orderId } = validationResult.data;
    
    // Validate order ID format
    if (!orderId || typeof orderId !== 'string' || orderId.length > 100) {
      return {
        statusCode: 400,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'INVALID_ORDER_ID',
          'Order ID must be a non-empty string with max 100 characters',
          null,
          requestId
        ))
      };
    }
    
    // Get order from DynamoDB
    try {
      const params = {
        TableName: ORDERS_TABLE,
        Key: {
          orderId: { S: orderId }
        }
      };
      
      const command = new GetItemCommand(params);
      const result = await dynamoClient.send(command);
      
      // Check if order exists
      if (!result.Item) {
        return {
          statusCode: 404,
          headers: getResponseHeaders(),
          body: JSON.stringify(createErrorResponse(
            'ORDER_NOT_FOUND',
            `Order with ID '${orderId}' not found`,
            null,
            requestId
          ))
        };
      }
      
      // Transform and return order
      const order = Order.fromDynamoDbItem(result.Item);
      
      return {
        statusCode: 200,
        headers: getResponseHeaders(),
        body: JSON.stringify(createApiResponse({
          order: {
            orderId: order.orderId,
            status: order.status,
            totalAmount: order.totalAmount,
            itemCount: order.items.length,
            customerInfo: {
              name: order.customerInfo.name,
              email: order.customerInfo.email
            },
            createdAt: order.createdAt,
            updatedAt: order.updatedAt
          }
        }, requestId))
      };
      
    } catch (error) {
      console.error('Error retrieving order:', error);
      return {
        statusCode: 500,
        headers: getResponseHeaders(),
        body: JSON.stringify(createErrorResponse(
          'DATABASE_ERROR',
          'Failed to retrieve order',
          error.message,
          requestId
        ))
      };
    }
    
  } catch (error) {
    console.error('Error in handleGetOrder:', error);
    
    return {
      statusCode: 500,
      headers: getResponseHeaders(),
      body: JSON.stringify(createErrorResponse(
        'INTERNAL_ERROR',
        'Failed to retrieve order',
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
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Cache-Control': 'no-cache' // Order data should not be cached
  };
}