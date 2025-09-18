const { SQSUtils, sqsUtils } = require('../sqs-utils');
const { SQSClient, SendMessageCommand, GetQueueAttributesCommand } = require('@aws-sdk/client-sqs');

// Mock AWS SDK
jest.mock('@aws-sdk/client-sqs');

describe('SQSUtils', () => {
  let mockSend;
  let sqsUtilsInstance;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock SQS client
    mockSend = jest.fn();
    SQSClient.mockImplementation(() => ({
      send: mockSend
    }));

    // Set environment variables
    process.env.ORDER_PROCESSING_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/123456789/order-processing-queue';
    process.env.ORDER_PROCESSING_DLQ_URL = 'https://sqs.us-east-1.amazonaws.com/123456789/order-processing-dlq';
    process.env.AWS_REGION = 'us-east-1';

    sqsUtilsInstance = new SQSUtils();
  });

  afterEach(() => {
    // Clean up environment variables
    delete process.env.ORDER_PROCESSING_QUEUE_URL;
    delete process.env.ORDER_PROCESSING_DLQ_URL;
    delete process.env.AWS_REGION;
  });

  describe('constructor', () => {
    it('should initialize with correct configuration', () => {
      expect(SQSClient).toHaveBeenCalledWith({
        region: 'us-east-1'
      });
      expect(sqsUtilsInstance.queueUrl).toBe('https://sqs.us-east-1.amazonaws.com/123456789/order-processing-queue');
      expect(sqsUtilsInstance.dlqUrl).toBe('https://sqs.us-east-1.amazonaws.com/123456789/order-processing-dlq');
    });

    it('should use default region when AWS_REGION is not set', () => {
      delete process.env.AWS_REGION;
      new SQSUtils();
      
      expect(SQSClient).toHaveBeenCalledWith({
        region: 'us-east-1'
      });
    });
  });

  describe('publishOrderMessage', () => {
    const validOrderData = {
      orderId: 'order-123',
      sessionId: 'session-456',
      items: [
        { productId: 'prod-1', quantity: 2, price: 1000, name: 'Test Product' }
      ],
      totalAmount: 2000,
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

    it('should successfully publish order message', async () => {
      const mockResult = { MessageId: 'msg-123' };
      mockSend.mockResolvedValue(mockResult);

      const result = await sqsUtilsInstance.publishOrderMessage(validOrderData);

      expect(mockSend).toHaveBeenCalledWith(expect.any(SendMessageCommand));
      expect(result).toEqual({
        success: true,
        messageId: 'msg-123',
        orderId: 'order-123'
      });
    });

    it('should include correct message attributes', async () => {
      const mockResult = { MessageId: 'msg-123' };
      mockSend.mockResolvedValue(mockResult);

      await sqsUtilsInstance.publishOrderMessage(validOrderData);

      const sendCall = mockSend.mock.calls[0][0];
      const commandInput = sendCall.input;

      expect(commandInput.MessageAttributes).toEqual({
        OrderId: {
          DataType: 'String',
          StringValue: 'order-123'
        },
        SessionId: {
          DataType: 'String',
          StringValue: 'session-456'
        },
        TotalAmount: {
          DataType: 'Number',
          StringValue: '2000'
        }
      });
    });

    it('should include timestamp in message body', async () => {
      const mockResult = { MessageId: 'msg-123' };
      mockSend.mockResolvedValue(mockResult);

      await sqsUtilsInstance.publishOrderMessage(validOrderData);

      const sendCall = mockSend.mock.calls[0][0];
      const messageBody = JSON.parse(sendCall.input.MessageBody);

      expect(messageBody.timestamp).toBeDefined();
      expect(new Date(messageBody.timestamp)).toBeInstanceOf(Date);
    });

    it('should handle options correctly', async () => {
      const mockResult = { MessageId: 'msg-123' };
      mockSend.mockResolvedValue(mockResult);

      const options = {
        delaySeconds: 30,
        messageGroupId: 'group-1',
        messageDeduplicationId: 'dedup-1',
        additionalData: { priority: 'high' }
      };

      await sqsUtilsInstance.publishOrderMessage(validOrderData, options);

      const sendCall = mockSend.mock.calls[0][0];
      const commandInput = sendCall.input;
      const messageBody = JSON.parse(commandInput.MessageBody);

      expect(commandInput.DelaySeconds).toBe(30);
      expect(commandInput.MessageGroupId).toBe('group-1');
      expect(commandInput.MessageDeduplicationId).toBe('dedup-1');
      expect(messageBody.priority).toBe('high');
    });

    it('should throw error when queue URL is not set', async () => {
      sqsUtilsInstance.queueUrl = null;

      await expect(sqsUtilsInstance.publishOrderMessage(validOrderData))
        .rejects.toThrow('ORDER_PROCESSING_QUEUE_URL environment variable is not set');
    });

    it('should handle SQS errors', async () => {
      const error = new Error('SQS service error');
      mockSend.mockRejectedValue(error);

      await expect(sqsUtilsInstance.publishOrderMessage(validOrderData))
        .rejects.toThrow('Failed to publish order message: SQS service error');
    });
  });

  describe('publishOrderMessageBatch', () => {
    const validOrderDataArray = [
      {
        orderId: 'order-1',
        sessionId: 'session-1',
        items: [{ productId: 'prod-1', quantity: 1, price: 1000, name: 'Product 1' }],
        totalAmount: 1000,
        customerInfo: { name: 'John Doe', email: 'john@example.com' }
      },
      {
        orderId: 'order-2',
        sessionId: 'session-2',
        items: [{ productId: 'prod-2', quantity: 2, price: 1500, name: 'Product 2' }],
        totalAmount: 3000,
        customerInfo: { name: 'Jane Smith', email: 'jane@example.com' }
      }
    ];

    it('should successfully publish batch of messages', async () => {
      const mockResult = { MessageId: 'msg-123' };
      mockSend.mockResolvedValue(mockResult);

      const result = await sqsUtilsInstance.publishOrderMessageBatch(validOrderDataArray);

      expect(mockSend).toHaveBeenCalledTimes(2);
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
    });

    it('should handle mixed success and failure', async () => {
      mockSend
        .mockResolvedValueOnce({ MessageId: 'msg-1' })
        .mockRejectedValueOnce(new Error('SQS error'));

      const result = await sqsUtilsInstance.publishOrderMessageBatch(validOrderDataArray);

      expect(result.successful).toHaveLength(1);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0]).toEqual({
        orderId: 'order-2',
        error: 'Failed to publish order message: SQS error'
      });
    });

    it('should throw error for empty array', async () => {
      await expect(sqsUtilsInstance.publishOrderMessageBatch([]))
        .rejects.toThrow('orderDataArray must be a non-empty array');
    });

    it('should throw error for batch size > 10', async () => {
      const largeArray = Array(11).fill(validOrderDataArray[0]);
      
      await expect(sqsUtilsInstance.publishOrderMessageBatch(largeArray))
        .rejects.toThrow('SQS batch size cannot exceed 10 messages');
    });

    it('should throw error for non-array input', async () => {
      await expect(sqsUtilsInstance.publishOrderMessageBatch('not-an-array'))
        .rejects.toThrow('orderDataArray must be a non-empty array');
    });
  });

  describe('getQueueAttributes', () => {
    it('should successfully get queue attributes', async () => {
      const mockAttributes = {
        ApproximateNumberOfMessages: '5',
        ApproximateNumberOfMessagesNotVisible: '2',
        VisibilityTimeout: '300'
      };
      mockSend.mockResolvedValue({ Attributes: mockAttributes });

      const result = await sqsUtilsInstance.getQueueAttributes();

      expect(mockSend).toHaveBeenCalledWith(expect.any(GetQueueAttributesCommand));
      expect(result).toEqual(mockAttributes);
    });

    it('should throw error when queue URL is not set', async () => {
      sqsUtilsInstance.queueUrl = null;

      await expect(sqsUtilsInstance.getQueueAttributes())
        .rejects.toThrow('ORDER_PROCESSING_QUEUE_URL environment variable is not set');
    });

    it('should handle SQS errors', async () => {
      const error = new Error('Access denied');
      mockSend.mockRejectedValue(error);

      await expect(sqsUtilsInstance.getQueueAttributes())
        .rejects.toThrow('Failed to get queue attributes: Access denied');
    });
  });

  describe('validateOrderData', () => {
    const validOrderData = {
      orderId: 'order-123',
      sessionId: 'session-456',
      items: [{ productId: 'prod-1', quantity: 1, price: 1000, name: 'Product' }],
      totalAmount: 1000,
      customerInfo: { name: 'John Doe', email: 'john@example.com' }
    };

    it('should validate correct order data', () => {
      expect(sqsUtilsInstance.validateOrderData(validOrderData)).toBe(true);
    });

    it('should throw error for missing required fields', () => {
      const invalidData = { ...validOrderData };
      delete invalidData.orderId;

      expect(() => sqsUtilsInstance.validateOrderData(invalidData))
        .toThrow('Missing required field: orderId');
    });

    it('should throw error for empty items array', () => {
      const invalidData = { ...validOrderData, items: [] };

      expect(() => sqsUtilsInstance.validateOrderData(invalidData))
        .toThrow('Order must contain at least one item');
    });

    it('should throw error for invalid total amount', () => {
      const invalidData = { ...validOrderData, totalAmount: -100 };

      expect(() => sqsUtilsInstance.validateOrderData(invalidData))
        .toThrow('Total amount must be a positive number');
    });

    it('should throw error for missing customer info', () => {
      const invalidData = { ...validOrderData, customerInfo: { name: 'John' } };

      expect(() => sqsUtilsInstance.validateOrderData(invalidData))
        .toThrow('Customer info must include name and email');
    });
  });

  describe('createRetryConfig', () => {
    it('should create default retry configuration', () => {
      const config = sqsUtilsInstance.createRetryConfig();

      expect(config.maxRetries).toBe(3);
      expect(config.baseDelay).toBe(30);
      expect(typeof config.calculateDelay).toBe('function');
    });

    it('should create custom retry configuration', () => {
      const config = sqsUtilsInstance.createRetryConfig(5, 60);

      expect(config.maxRetries).toBe(5);
      expect(config.baseDelay).toBe(60);
    });

    it('should calculate exponential backoff correctly', () => {
      const config = sqsUtilsInstance.createRetryConfig(3, 30);

      expect(config.calculateDelay(0)).toBe(30);  // 30 * 2^0
      expect(config.calculateDelay(1)).toBe(60);  // 30 * 2^1
      expect(config.calculateDelay(2)).toBe(120); // 30 * 2^2
      expect(config.calculateDelay(10)).toBe(900); // Max 15 minutes
    });
  });

  describe('singleton export', () => {
    it('should export singleton instance', () => {
      expect(sqsUtils).toBeInstanceOf(SQSUtils);
    });
  });
});