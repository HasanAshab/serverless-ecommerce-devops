const { handler } = require('../order-processor');
const { DynamoDBClient, UpdateItemCommand, GetItemCommand } = require('@aws-sdk/client-dynamodb');
const { Order, OrderStatus } = require('../../types/order');

// Mock AWS SDK
jest.mock('@aws-sdk/client-dynamodb');
jest.mock('../../utils', () => ({
  generateRequestId: jest.fn(() => 'test-request-id')
}));

describe('Order Processor Lambda', () => {
  let mockDynamoClient;
  let mockSend;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock DynamoDB client
    mockSend = jest.fn();
    mockDynamoClient = {
      send: mockSend
    };
    DynamoDBClient.mockImplementation(() => mockDynamoClient);
    
    // Mock environment variables
    process.env.ORDERS_TABLE_NAME = 'test-orders-table';
    process.env.AWS_REGION = 'us-east-1';
    
    // Mock console methods
    jest.spyOn(console, 'log').mockImplementation();
    jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    // Restore console methods
    console.log.mockRestore();
    console.error.mockRestore();
  });

  describe('handler', () => {
    it('should process single SQS record successfully', async () => {
      // Mock order data
      const mockOrder = createMockOrder();
      const mockDynamoItem = mockOrder.toDynamoDbItem();
      
      // Mock DynamoDB responses
      mockSend
        .mockResolvedValueOnce({ Item: mockDynamoItem }) // GetItem
        .mockResolvedValueOnce({}) // UpdateItem (PROCESSING)
        .mockResolvedValueOnce({}); // UpdateItem (COMPLETED)
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId,
              totalAmount: mockOrder.totalAmount
            }),
            attributes: {
              ApproximateReceiveCount: '1'
            }
          }
        ]
      };

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.processedCount).toBe(1);
      expect(result.successfulCount).toBe(1);
      expect(result.failedCount).toBe(0);
      expect(result.results[0].success).toBe(true);
      expect(result.results[0].orderId).toBe(mockOrder.orderId);
      expect(result.results[0].status).toBe('completed');
    });

    it('should process multiple SQS records', async () => {
      const mockOrder1 = createMockOrder('order1');
      const mockOrder2 = createMockOrder('order2');
      
      // Mock DynamoDB responses for both orders
      mockSend
        .mockResolvedValueOnce({ Item: mockOrder1.toDynamoDbItem() }) // GetItem order1
        .mockResolvedValueOnce({}) // UpdateItem order1 PROCESSING
        .mockResolvedValueOnce({}) // UpdateItem order1 COMPLETED
        .mockResolvedValueOnce({ Item: mockOrder2.toDynamoDbItem() }) // GetItem order2
        .mockResolvedValueOnce({}) // UpdateItem order2 PROCESSING
        .mockResolvedValueOnce({}); // UpdateItem order2 COMPLETED
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder1.orderId,
              sessionId: mockOrder1.sessionId,
              totalAmount: mockOrder1.totalAmount
            }),
            attributes: { ApproximateReceiveCount: '1' }
          },
          {
            body: JSON.stringify({
              orderId: mockOrder2.orderId,
              sessionId: mockOrder2.sessionId,
              totalAmount: mockOrder2.totalAmount
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.processedCount).toBe(2);
      expect(result.successfulCount).toBe(2);
      expect(result.failedCount).toBe(0);
    });

    it('should skip already completed orders', async () => {
      const mockOrder = createMockOrder();
      mockOrder.status = OrderStatus.COMPLETED;
      
      mockSend.mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() });
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(true);
      expect(result.results[0].status).toBe('already_completed');
      
      // Should only call GetItem, no UpdateItem calls
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should skip already failed orders', async () => {
      const mockOrder = createMockOrder();
      mockOrder.status = OrderStatus.FAILED;
      
      mockSend.mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() });
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(true);
      expect(result.results[0].status).toBe('already_failed');
    });

    it('should handle order not found in database', async () => {
      mockSend.mockResolvedValueOnce({ Item: null }); // Order not found
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: 'nonexistent-order',
              sessionId: 'test-session'
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toContain('not found in database');
    });

    it('should handle invalid message format', async () => {
      const event = {
        Records: [
          {
            body: JSON.stringify({
              // Missing orderId and sessionId
              totalAmount: 1000
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toContain('Invalid message format');
    });

    it('should handle malformed JSON in message body', async () => {
      const event = {
        Records: [
          {
            body: 'invalid json',
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
    });

    it('should retry on retryable errors', async () => {
      const mockOrder = createMockOrder();
      
      // Mock GetItem success, then UpdateItem failure (retryable)
      mockSend
        .mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() })
        .mockRejectedValueOnce(new Error('ThrottlingException'));
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '2' } // Second attempt
          }
        ]
      };

      // Should throw error to trigger SQS retry
      await expect(handler(event)).rejects.toThrow('ThrottlingException');
    });

    it('should mark order as failed after max retries', async () => {
      const mockOrder = createMockOrder();
      
      // Mock GetItem success, then UpdateItem failure (retryable)
      mockSend
        .mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() })
        .mockRejectedValueOnce(new Error('ThrottlingException'))
        .mockResolvedValueOnce({}); // UpdateItem to FAILED
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '3' } // Max retries reached
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].status).toBe('failed');
      expect(result.results[0].retryCount).toBe(3);
    });

    it('should handle DynamoDB errors gracefully', async () => {
      mockSend.mockRejectedValueOnce(new Error('DynamoDB connection failed'));
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: 'test-order',
              sessionId: 'test-session'
            }),
            attributes: { ApproximateReceiveCount: '3' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].error).toContain('Failed to retrieve order');
    });
  });

  describe('order workflow simulation', () => {
    it('should complete full order workflow', async () => {
      const mockOrder = createMockOrder();
      
      mockSend
        .mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() })
        .mockResolvedValueOnce({}) // PROCESSING
        .mockResolvedValueOnce({}); // COMPLETED
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(true);
      expect(result.results[0].status).toBe('completed');
      
      // Verify status updates
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({
            UpdateExpression: 'SET #status = :status, #updatedAt = :updatedAt',
            ExpressionAttributeValues: {
              ':status': { S: OrderStatus.PROCESSING },
              ':updatedAt': { S: expect.any(String) }
            }
          })
        })
      );
      
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          input: expect.objectContaining({
            UpdateExpression: 'SET #status = :status, #updatedAt = :updatedAt',
            ExpressionAttributeValues: {
              ':status': { S: OrderStatus.COMPLETED },
              ':updatedAt': { S: expect.any(String) }
            }
          })
        })
      );
    });

    it('should handle workflow validation errors', async () => {
      const mockOrder = createMockOrder();
      // Create order with invalid items to trigger validation error
      mockOrder.items = [{ productId: '', name: '', quantity: 0, price: 0 }];
      
      mockSend
        .mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() })
        .mockResolvedValueOnce({}) // PROCESSING
        .mockResolvedValueOnce({}); // FAILED
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '3' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].status).toBe('failed');
    });
  });

  describe('error classification', () => {
    it('should identify retryable AWS errors', async () => {
      const retryableErrors = [
        'ThrottlingException',
        'ProvisionedThroughputExceededException',
        'ServiceUnavailable',
        'InternalServerError'
      ];

      for (const errorName of retryableErrors) {
        const mockOrder = createMockOrder();
        
        mockSend
          .mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() })
          .mockRejectedValueOnce(Object.assign(new Error('Test error'), { name: errorName }));
        
        const event = {
          Records: [
            {
              body: JSON.stringify({
                orderId: mockOrder.orderId,
                sessionId: mockOrder.sessionId
              }),
              attributes: { ApproximateReceiveCount: '1' }
            }
          ]
        };

        await expect(handler(event)).rejects.toThrow();
        
        // Reset mocks for next iteration
        jest.clearAllMocks();
        mockSend = jest.fn();
        mockDynamoClient.send = mockSend;
      }
    });

    it('should identify non-retryable errors', async () => {
      const mockOrder = createMockOrder();
      
      mockSend
        .mockResolvedValueOnce({ Item: mockOrder.toDynamoDbItem() })
        .mockRejectedValueOnce(new Error('ValidationException'))
        .mockResolvedValueOnce({}); // FAILED status update
      
      const event = {
        Records: [
          {
            body: JSON.stringify({
              orderId: mockOrder.orderId,
              sessionId: mockOrder.sessionId
            }),
            attributes: { ApproximateReceiveCount: '1' }
          }
        ]
      };

      const result = await handler(event);

      expect(result.results[0].success).toBe(false);
      expect(result.results[0].status).toBe('failed');
    });
  });
});

/**
 * Helper function to create mock order
 */
function createMockOrder(orderId = 'test-order-123') {
  return new Order({
    orderId,
    sessionId: 'test-session-456',
    status: OrderStatus.PENDING,
    items: [
      {
        productId: 'prod-1',
        name: 'Test Product 1',
        price: 1999,
        quantity: 2
      },
      {
        productId: 'prod-2',
        name: 'Test Product 2',
        price: 2999,
        quantity: 1
      }
    ],
    totalAmount: 6997,
    customerInfo: {
      name: 'John Doe',
      email: 'john.doe@example.com',
      address: {
        street: '123 Main St',
        city: 'Anytown',
        state: 'CA',
        zipCode: '12345'
      }
    }
  });
}