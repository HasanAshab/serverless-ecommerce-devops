const { handler } = require('../cart-api');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');

// Mock AWS SDK
jest.mock('@aws-sdk/client-dynamodb');

describe('Cart API Lambda Function', () => {
  let mockSend;

  beforeEach(() => {
    mockSend = jest.fn();
    DynamoDBClient.mockImplementation(() => ({
      send: mockSend
    }));
    
    // Set environment variables
    process.env.CART_TABLE_NAME = 'test-cart-table';
    process.env.AWS_REGION = 'us-east-1';
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /cart - Add to cart', () => {
    it('should add new item to empty cart', async () => {
      // Mock empty cart response
      mockSend
        .mockResolvedValueOnce({ Item: null }) // GET cart (empty)
        .mockResolvedValueOnce({}); // PUT cart

      const event = {
        httpMethod: 'POST',
        resource: '/cart',
        body: JSON.stringify({
          sessionId: 'session_123',
          productId: 'prod_1',
          name: 'Test Product',
          price: 1999,
          quantity: 2
        })
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.success).toBe(true);
      expect(body.data.cart.sessionId).toBe('session_123');
      expect(body.data.cart.items).toHaveLength(1);
      expect(body.data.cart.items[0].productId).toBe('prod_1');
      expect(body.data.cart.items[0].quantity).toBe(2);
      expect(body.data.cart.totalAmount).toBe(3998);
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('should update quantity for existing item', async () => {
      // Mock existing cart with item
      const existingCart = {
        sessionId: { S: 'session_123' },
        items: {
          L: [{
            M: {
              productId: { S: 'prod_1' },
              name: { S: 'Test Product' },
              price: { N: '1999' },
              quantity: { N: '1' }
            }
          }]
        },
        totalAmount: { N: '1999' },
        createdAt: { S: '2023-01-01T00:00:00.000Z' },
        updatedAt: { S: '2023-01-01T00:00:00.000Z' },
        ttl: { N: '1672531200' }
      };

      mockSend
        .mockResolvedValueOnce({ Item: existingCart }) // GET cart
        .mockResolvedValueOnce({}); // PUT cart

      const event = {
        httpMethod: 'POST',
        resource: '/cart',
        body: JSON.stringify({
          sessionId: 'session_123',
          productId: 'prod_1',
          name: 'Test Product',
          price: 1999,
          quantity: 1
        })
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.data.cart.items[0].quantity).toBe(2);
      expect(body.data.cart.totalAmount).toBe(3998);
    });

    it('should return 400 for missing session ID', async () => {
      const event = {
        httpMethod: 'POST',
        resource: '/cart',
        body: JSON.stringify({
          productId: 'prod_1',
          name: 'Test Product',
          price: 1999,
          quantity: 1
        })
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_SESSION_ID');
    });

    it('should return 400 for invalid cart item data', async () => {
      const event = {
        httpMethod: 'POST',
        resource: '/cart',
        body: JSON.stringify({
          sessionId: 'session_123',
          productId: 'prod_1',
          name: 'Test Product',
          price: -100, // Invalid price
          quantity: 1
        })
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INVALID_CART_ITEM');
    });
  });

  describe('GET /cart/{sessionId} - Get cart', () => {
    it('should return existing cart', async () => {
      const existingCart = {
        sessionId: { S: 'session_123' },
        items: {
          L: [{
            M: {
              productId: { S: 'prod_1' },
              name: { S: 'Test Product' },
              price: { N: '1999' },
              quantity: { N: '2' }
            }
          }]
        },
        totalAmount: { N: '3998' },
        createdAt: { S: '2023-01-01T00:00:00.000Z' },
        updatedAt: { S: '2023-01-01T00:00:00.000Z' },
        ttl: { N: '1672531200' }
      };

      mockSend.mockResolvedValueOnce({ Item: existingCart });

      const event = {
        httpMethod: 'GET',
        resource: '/cart/{sessionId}',
        pathParameters: { sessionId: 'session_123' }
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.data.cart.sessionId).toBe('session_123');
      expect(body.data.cart.items).toHaveLength(1);
      expect(body.data.cart.totalAmount).toBe(3998);
    });

    it('should return empty cart when not found', async () => {
      mockSend.mockResolvedValueOnce({ Item: null });

      const event = {
        httpMethod: 'GET',
        resource: '/cart/{sessionId}',
        pathParameters: { sessionId: 'session_123' }
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.data.cart.sessionId).toBe('session_123');
      expect(body.data.cart.items).toHaveLength(0);
      expect(body.data.cart.totalAmount).toBe(0);
    });

    it('should return 400 for missing session ID', async () => {
      const event = {
        httpMethod: 'GET',
        resource: '/cart/{sessionId}',
        pathParameters: {}
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(400);
      expect(body.error.code).toBe('INVALID_PATH_PARAMS');
    });
  });

  describe('DELETE /cart/{sessionId}/items/{productId} - Remove from cart', () => {
    it('should remove item from cart', async () => {
      const existingCart = {
        sessionId: { S: 'session_123' },
        items: {
          L: [
            {
              M: {
                productId: { S: 'prod_1' },
                name: { S: 'Product 1' },
                price: { N: '1999' },
                quantity: { N: '1' }
              }
            },
            {
              M: {
                productId: { S: 'prod_2' },
                name: { S: 'Product 2' },
                price: { N: '2999' },
                quantity: { N: '1' }
              }
            }
          ]
        },
        totalAmount: { N: '4998' },
        createdAt: { S: '2023-01-01T00:00:00.000Z' },
        updatedAt: { S: '2023-01-01T00:00:00.000Z' },
        ttl: { N: '1672531200' }
      };

      mockSend
        .mockResolvedValueOnce({ Item: existingCart }) // GET cart
        .mockResolvedValueOnce({}); // PUT updated cart

      const event = {
        httpMethod: 'DELETE',
        resource: '/cart/{sessionId}/items/{productId}',
        pathParameters: { 
          sessionId: 'session_123',
          productId: 'prod_1'
        }
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.data.cart.items).toHaveLength(1);
      expect(body.data.cart.items[0].productId).toBe('prod_2');
      expect(body.data.cart.totalAmount).toBe(2999);
    });

    it('should delete cart when removing last item', async () => {
      const existingCart = {
        sessionId: { S: 'session_123' },
        items: {
          L: [{
            M: {
              productId: { S: 'prod_1' },
              name: { S: 'Product 1' },
              price: { N: '1999' },
              quantity: { N: '1' }
            }
          }]
        },
        totalAmount: { N: '1999' },
        createdAt: { S: '2023-01-01T00:00:00.000Z' },
        updatedAt: { S: '2023-01-01T00:00:00.000Z' },
        ttl: { N: '1672531200' }
      };

      mockSend
        .mockResolvedValueOnce({ Item: existingCart }) // GET cart
        .mockResolvedValueOnce({}); // DELETE cart

      const event = {
        httpMethod: 'DELETE',
        resource: '/cart/{sessionId}/items/{productId}',
        pathParameters: { 
          sessionId: 'session_123',
          productId: 'prod_1'
        }
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.data.cart.items).toHaveLength(0);
      expect(body.data.cart.totalAmount).toBe(0);
    });

    it('should return 404 for non-existent cart', async () => {
      mockSend.mockResolvedValueOnce({ Item: null });

      const event = {
        httpMethod: 'DELETE',
        resource: '/cart/{sessionId}/items/{productId}',
        pathParameters: { 
          sessionId: 'session_123',
          productId: 'prod_1'
        }
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(404);
      expect(body.error.code).toBe('CART_NOT_FOUND');
    });

    it('should return 404 for non-existent item', async () => {
      const existingCart = {
        sessionId: { S: 'session_123' },
        items: { L: [] },
        totalAmount: { N: '0' },
        createdAt: { S: '2023-01-01T00:00:00.000Z' },
        updatedAt: { S: '2023-01-01T00:00:00.000Z' },
        ttl: { N: '1672531200' }
      };

      mockSend.mockResolvedValueOnce({ Item: existingCart });

      const event = {
        httpMethod: 'DELETE',
        resource: '/cart/{sessionId}/items/{productId}',
        pathParameters: { 
          sessionId: 'session_123',
          productId: 'prod_1'
        }
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(404);
      expect(body.error.code).toBe('ITEM_NOT_FOUND');
    });
  });

  describe('Error handling', () => {
    it('should return 405 for unsupported methods', async () => {
      const event = {
        httpMethod: 'PUT',
        resource: '/cart'
      };

      const result = await handler(event);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(405);
      expect(body.error.code).toBe('METHOD_NOT_ALLOWED');
    });

    it('should handle OPTIONS requests', async () => {
      const event = {
        httpMethod: 'OPTIONS',
        resource: '/cart'
      };

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      expect(result.body).toBe('');
    });
  });
});