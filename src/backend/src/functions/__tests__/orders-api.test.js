const { handler } = require('../orders-api');
const { DynamoDBClient, GetItemCommand, PutItemCommand } = require('@aws-sdk/client-dynamodb');
const { SQSClient, SendMessageCommand } = require('@aws-sdk/client-sqs');

// Mock AWS SDK clients
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('@aws-sdk/client-sqs');

describe('Orders API Lambda Function', () => {
  let mockDynamoSend;
  let mockSqsSend;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock DynamoDB client
    mockDynamoSend = jest.fn();
    DynamoDBClient.mockImplementation(() => ({
      send: mockDynamoSend
    }));
    
    // Mock SQS client
    mockSqsSend = jest.fn();
    SQSClient.mockImplementation(() => ({
      send: mockSqsSend
    }));
    
    // Set environment variables
    process.env.ORDERS_TABLE_NAME = 'test-orders-table';
    process.env.ORDER_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/123456789/test-queue';
    process.env.AWS_REGION = 'us-east-1';
  });

  afterEach(() => {
    delete process.env.ORDERS_TABLE_NAME;
    delete process.env.ORDER_QUEUE_URL;
    delete process.env.AWS_REGION;
  });

  describe('POST /orders - Create Order', () => {
    const validOrderData = {
      sessionId: 'session_123',
      items: [
        {
          productId: 'prod_1',
          name: 'Test Product',
          price: 1999,
          quantity: 2
        }
      ],
      customerInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        address: {
          street: '123 Main St',
          city: 'Anytown',
          state: 'CA',
          zipCode: '12345'
        }
      }
    };

    const createPostEvent = (body) => ({
      httpMethod: 'POST',
      resource: '/orders',
      body: JSON.stringify(body),
      pathParameters: null,
      queryStringParameters: null
    });

    test('should create order successfully', async () => {
      // Mock successful DynamoDB put
      mockDynamoSend.mockResolvedValueOnce({});
      
      // Mock successful SQS send
      mockSqsSend.mockResolvedValueOnce({
        MessageId: 'msg_123'
      });

      const event = createPostEvent(validOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(201);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(true);
      expect(responseBody.data.order).toHaveProperty('orderId');
      expect(responseBody.data.order.status).toBe('PENDING');
      expect(responseBody.data.order.totalAmount).toBe(3998); // 1999 * 2
      expect(responseBody.data.order.itemCount).toBe(1);
      expect(responseBody.data.message).toBe('Order created successfully');

      // Verify DynamoDB put was called
      expect(mockDynamoSend).toHaveBeenCalledWith(expect.any(PutItemCommand));
      
      // Verify SQS send was called
      expect(mockSqsSend).toHaveBeenCalledWith(expect.any(SendMessageCommand));
    });

    test('should handle invalid JSON body', async () => {
      const event = {
        httpMethod: 'POST',
        resource: '/orders',
        body: 'invalid json',
        pathParameters: null,
        queryStringParameters: null
      };

      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('INVALID_JSON');
    });

    test('should validate required fields', async () => {
      const invalidOrderData = {
        // Missing sessionId
        items: [],
        customerInfo: {
          name: 'John Doe',
          email: 'john@example.com'
        }
      };

      const event = createPostEvent(invalidOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('VALIDATION_ERROR');
      expect(responseBody.error.message).toContain('Session ID is required');
    });

    test('should validate customer info', async () => {
      const invalidOrderData = {
        sessionId: 'session_123',
        items: [
          {
            productId: 'prod_1',
            name: 'Test Product',
            price: 1999,
            quantity: 1
          }
        ],
        customerInfo: {
          name: 'John Doe',
          email: 'invalid-email', // Invalid email
          address: {
            street: '123 Main St',
            city: 'Anytown',
            state: 'CA',
            zipCode: 'invalid' // Invalid zip
          }
        }
      };

      const event = createPostEvent(invalidOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('VALIDATION_ERROR');
    });

    test('should validate order items', async () => {
      const invalidOrderData = {
        sessionId: 'session_123',
        items: [
          {
            productId: 'prod_1',
            name: 'Test Product',
            price: -100, // Invalid negative price
            quantity: 0 // Invalid zero quantity
          }
        ],
        customerInfo: validOrderData.customerInfo
      };

      const event = createPostEvent(invalidOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('VALIDATION_ERROR');
    });

    test('should handle DynamoDB errors', async () => {
      // Mock DynamoDB error
      mockDynamoSend.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createPostEvent(validOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(500);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('DATABASE_ERROR');
    });

    test('should handle duplicate order ID', async () => {
      // Mock conditional check failed error
      const conditionalError = new Error('Conditional check failed');
      conditionalError.name = 'ConditionalCheckFailedException';
      mockDynamoSend.mockRejectedValueOnce(conditionalError);

      const event = createPostEvent(validOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(409);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('ORDER_ALREADY_EXISTS');
    });

    test('should continue if SQS fails', async () => {
      // Mock successful DynamoDB put
      mockDynamoSend.mockResolvedValueOnce({});
      
      // Mock SQS error
      mockSqsSend.mockRejectedValueOnce(new Error('SQS error'));

      const event = createPostEvent(validOrderData);
      const result = await handler(event);

      // Should still succeed even if SQS fails
      expect(result.statusCode).toBe(201);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(true);
    });

    test('should work without SQS queue URL configured', async () => {
      // Remove SQS queue URL
      delete process.env.ORDER_QUEUE_URL;
      
      // Mock successful DynamoDB put
      mockDynamoSend.mockResolvedValueOnce({});

      const event = createPostEvent(validOrderData);
      const result = await handler(event);

      expect(result.statusCode).toBe(201);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(true);
      
      // SQS should not be called
      expect(mockSqsSend).not.toHaveBeenCalled();
    });
  });

  describe('GET /orders/{orderId} - Get Order', () => {
    const mockOrderItem = {
      orderId: { S: 'order_123' },
      sessionId: { S: 'session_123' },
      status: { S: 'PENDING' },
      items: {
        L: [
          {
            M: {
              productId: { S: 'prod_1' },
              name: { S: 'Test Product' },
              price: { N: '1999' },
              quantity: { N: '2' }
            }
          }
        ]
      },
      totalAmount: { N: '3998' },
      customerInfo: {
        M: {
          name: { S: 'John Doe' },
          email: { S: 'john@example.com' },
          address: {
            M: {
              street: { S: '123 Main St' },
              city: { S: 'Anytown' },
              state: { S: 'CA' },
              zipCode: { S: '12345' }
            }
          }
        }
      },
      createdAt: { S: '2023-01-01T00:00:00.000Z' },
      updatedAt: { S: '2023-01-01T00:00:00.000Z' }
    };

    const createGetEvent = (orderId) => ({
      httpMethod: 'GET',
      resource: '/orders/{orderId}',
      pathParameters: { orderId },
      body: null,
      queryStringParameters: null
    });

    test('should get order successfully', async () => {
      // Mock successful DynamoDB get
      mockDynamoSend.mockResolvedValueOnce({
        Item: mockOrderItem
      });

      const event = createGetEvent('order_123');
      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(true);
      expect(responseBody.data.order.orderId).toBe('order_123');
      expect(responseBody.data.order.status).toBe('PENDING');
      expect(responseBody.data.order.totalAmount).toBe(3998);
      expect(responseBody.data.order.itemCount).toBe(1);
      expect(responseBody.data.order.customerInfo.name).toBe('John Doe');

      // Verify DynamoDB get was called
      expect(mockDynamoSend).toHaveBeenCalledWith(expect.any(GetItemCommand));
    });

    test('should handle missing order ID', async () => {
      const event = createGetEvent(null);
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('INVALID_PATH_PARAMS');
    });

    test('should handle invalid order ID format', async () => {
      const event = createGetEvent('a'.repeat(101)); // Too long
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('INVALID_ORDER_ID');
    });

    test('should handle order not found', async () => {
      // Mock DynamoDB returning no item
      mockDynamoSend.mockResolvedValueOnce({});

      const event = createGetEvent('nonexistent_order');
      const result = await handler(event);

      expect(result.statusCode).toBe(404);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('ORDER_NOT_FOUND');
    });

    test('should handle DynamoDB errors', async () => {
      // Mock DynamoDB error
      mockDynamoSend.mockRejectedValueOnce(new Error('DynamoDB error'));

      const event = createGetEvent('order_123');
      const result = await handler(event);

      expect(result.statusCode).toBe(500);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('DATABASE_ERROR');
    });
  });

  describe('HTTP Method Handling', () => {
    test('should handle OPTIONS request', async () => {
      const event = {
        httpMethod: 'OPTIONS',
        resource: '/orders',
        pathParameters: null,
        body: null,
        queryStringParameters: null
      };

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('');
      expect(result.headers).toHaveProperty('Access-Control-Allow-Origin', '*');
    });

    test('should handle unsupported HTTP method', async () => {
      const event = {
        httpMethod: 'PUT',
        resource: '/orders',
        pathParameters: null,
        body: null,
        queryStringParameters: null
      };

      const result = await handler(event);

      expect(result.statusCode).toBe(405);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('METHOD_NOT_ALLOWED');
    });
  });

  describe('Error Handling', () => {
    test('should handle unexpected errors', async () => {
      // Mock an unexpected error by making JSON.parse fail
      const event = {
        httpMethod: 'POST',
        resource: '/orders',
        body: JSON.stringify({ test: 'data' }),
        pathParameters: null,
        queryStringParameters: null
      };

      // Mock DynamoDB to throw an unexpected error
      mockDynamoSend.mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(500);
      
      const responseBody = JSON.parse(result.body);
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('INTERNAL_SERVER_ERROR');
    });
  });

  describe('Response Headers', () => {
    test('should include CORS headers', async () => {
      const event = {
        httpMethod: 'OPTIONS',
        resource: '/orders',
        pathParameters: null,
        body: null,
        queryStringParameters: null
      };

      const result = await handler(event);

      expect(result.headers).toHaveProperty('Access-Control-Allow-Origin', '*');
      expect(result.headers).toHaveProperty('Access-Control-Allow-Headers');
      expect(result.headers).toHaveProperty('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      expect(result.headers).toHaveProperty('Content-Type', 'application/json');
      expect(result.headers).toHaveProperty('Cache-Control', 'no-cache');
    });
  });
});