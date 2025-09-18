import { jest } from '@jest/globals';
import { handler } from '../data-seeder.js';

// Mock AWS SDK
const mockSend = jest.fn();
const mockDynamoDBDocumentClient = {
  send: mockSend
};

jest.unstable_mockModule('@aws-sdk/lib-dynamodb', () => ({
  DynamoDBDocumentClient: {
    from: jest.fn(() => mockDynamoDBDocumentClient)
  },
  BatchWriteCommand: jest.fn(),
  ScanCommand: jest.fn()
}));

jest.unstable_mockModule('@aws-sdk/client-dynamodb', () => ({
  DynamoDBClient: jest.fn()
}));

// Mock fs module
jest.unstable_mockModule('fs', () => ({
  readFileSync: jest.fn(() => JSON.stringify([
    {
      id: 'test-001',
      name: 'Test Product',
      description: 'Test Description',
      price: 1000,
      category: 'electronics',
      imageUrl: 'https://example.com/image.jpg',
      inStock: true
    }
  ]))
}));

// Mock fetch for CloudFormation response
global.fetch = jest.fn(() => 
  Promise.resolve({
    status: 200,
    ok: true
  })
);

describe('Data Seeder Lambda', () => {
  const mockContext = {
    logStreamName: 'test-log-stream'
  };

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PRODUCTS_TABLE_NAME = 'test-products-table';
    process.env.AWS_REGION = 'us-east-1';
  });

  afterEach(() => {
    delete process.env.PRODUCTS_TABLE_NAME;
    delete process.env.AWS_REGION;
  });

  describe('CDK Custom Resource Events', () => {
    test('should handle Create request successfully', async () => {
      const event = {
        RequestType: 'Create',
        ResponseURL: 'https://example.com/response',
        StackId: 'test-stack',
        RequestId: 'test-request',
        LogicalResourceId: 'test-resource'
      };

      // Mock empty table (no existing products)
      mockSend.mockResolvedValueOnce({ Count: 0 });
      // Mock successful batch write
      mockSend.mockResolvedValueOnce({});

      await handler(event, mockContext);

      expect(mockSend).toHaveBeenCalledTimes(2); // Scan + BatchWrite
      expect(global.fetch).toHaveBeenCalledWith(
        event.ResponseURL,
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"Status":"SUCCESS"')
        })
      );
    });

    test('should handle Update request successfully', async () => {
      const event = {
        RequestType: 'Update',
        ResponseURL: 'https://example.com/response',
        StackId: 'test-stack',
        RequestId: 'test-request',
        LogicalResourceId: 'test-resource'
      };

      // Mock existing products
      mockSend.mockResolvedValueOnce({ Count: 5 });
      // Mock successful batch write
      mockSend.mockResolvedValueOnce({});

      await handler(event, mockContext);

      expect(mockSend).toHaveBeenCalledTimes(2); // Scan + BatchWrite
      expect(global.fetch).toHaveBeenCalledWith(
        event.ResponseURL,
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"Status":"SUCCESS"')
        })
      );
    });

    test('should handle Delete request successfully', async () => {
      const event = {
        RequestType: 'Delete',
        ResponseURL: 'https://example.com/response',
        StackId: 'test-stack',
        RequestId: 'test-request',
        LogicalResourceId: 'test-resource'
      };

      // Mock products to delete
      mockSend.mockResolvedValueOnce({
        Items: [{ id: 'test-001' }, { id: 'test-002' }]
      });
      // Mock successful batch delete
      mockSend.mockResolvedValueOnce({});

      await handler(event, mockContext);

      expect(mockSend).toHaveBeenCalledTimes(2); // Scan + BatchWrite (delete)
      expect(global.fetch).toHaveBeenCalledWith(
        event.ResponseURL,
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"Status":"SUCCESS"')
        })
      );
    });
  });

  describe('Direct Lambda Invocation', () => {
    test('should handle direct invocation successfully', async () => {
      const event = {}; // No RequestType indicates direct invocation

      // Mock successful batch write
      mockSend.mockResolvedValueOnce({});

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(200);
      expect(JSON.parse(result.body)).toEqual({
        message: 'Product data seeded successfully',
        timestamp: expect.any(String)
      });
    });

    test('should handle errors in direct invocation', async () => {
      const event = {};

      // Mock DynamoDB error
      mockSend.mockRejectedValueOnce(new Error('DynamoDB error'));

      const result = await handler(event, mockContext);

      expect(result.statusCode).toBe(500);
      expect(JSON.parse(result.body)).toEqual({
        error: 'Failed to seed product data',
        message: 'DynamoDB error'
      });
    });
  });

  describe('Error Handling', () => {
    test('should handle missing table name', async () => {
      delete process.env.PRODUCTS_TABLE_NAME;

      const event = {
        RequestType: 'Create',
        ResponseURL: 'https://example.com/response',
        StackId: 'test-stack',
        RequestId: 'test-request',
        LogicalResourceId: 'test-resource'
      };

      await handler(event, mockContext);

      expect(global.fetch).toHaveBeenCalledWith(
        event.ResponseURL,
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"Status":"FAILED"')
        })
      );
    });

    test('should handle DynamoDB errors in CDK custom resource', async () => {
      const event = {
        RequestType: 'Create',
        ResponseURL: 'https://example.com/response',
        StackId: 'test-stack',
        RequestId: 'test-request',
        LogicalResourceId: 'test-resource'
      };

      // Mock DynamoDB error
      mockSend.mockRejectedValueOnce(new Error('DynamoDB connection failed'));

      await handler(event, mockContext);

      expect(global.fetch).toHaveBeenCalledWith(
        event.ResponseURL,
        expect.objectContaining({
          method: 'PUT',
          body: expect.stringContaining('"Status":"FAILED"')
        })
      );
    });
  });
});