const { SQSClient, SendMessageCommand, GetQueueAttributesCommand } = require('@aws-sdk/client-sqs');

/**
 * SQS utility class for order processing queue operations
 * Handles message publishing with retry logic and error handling
 */
class SQSUtils {
  constructor() {
    this.client = new SQSClient({
      region: process.env.AWS_REGION || 'us-east-1'
    });
    this.queueUrl = process.env.ORDER_PROCESSING_QUEUE_URL;
    this.dlqUrl = process.env.ORDER_PROCESSING_DLQ_URL;
  }

  /**
   * Publish order message to SQS queue
   * @param {Object} orderData - Order data to be processed
   * @param {Object} options - Additional options for message publishing
   * @returns {Promise<Object>} SQS send message result
   */
  async publishOrderMessage(orderData, options = {}) {
    if (!this.queueUrl) {
      throw new Error('ORDER_PROCESSING_QUEUE_URL environment variable is not set');
    }

    const messageBody = {
      orderId: orderData.orderId,
      sessionId: orderData.sessionId,
      items: orderData.items,
      totalAmount: orderData.totalAmount,
      customerInfo: orderData.customerInfo,
      timestamp: new Date().toISOString(),
      ...options.additionalData
    };

    const params = {
      QueueUrl: this.queueUrl,
      MessageBody: JSON.stringify(messageBody),
      MessageAttributes: {
        OrderId: {
          DataType: 'String',
          StringValue: orderData.orderId
        },
        SessionId: {
          DataType: 'String',
          StringValue: orderData.sessionId
        },
        TotalAmount: {
          DataType: 'Number',
          StringValue: orderData.totalAmount.toString()
        }
      },
      // Add delay if specified (useful for testing or scheduled processing)
      DelaySeconds: options.delaySeconds || 0
    };

    // Add message deduplication for FIFO queues if needed
    if (options.messageGroupId) {
      params.MessageGroupId = options.messageGroupId;
    }
    if (options.messageDeduplicationId) {
      params.MessageDeduplicationId = options.messageDeduplicationId;
    }

    try {
      const command = new SendMessageCommand(params);
      const result = await this.client.send(command);
      
      console.log('Order message published successfully:', {
        messageId: result.MessageId,
        orderId: orderData.orderId,
        queueUrl: this.queueUrl
      });

      return {
        success: true,
        messageId: result.MessageId,
        orderId: orderData.orderId
      };
    } catch (error) {
      console.error('Failed to publish order message:', {
        error: error.message,
        orderId: orderData.orderId,
        queueUrl: this.queueUrl
      });
      
      throw new Error(`Failed to publish order message: ${error.message}`);
    }
  }

  /**
   * Publish multiple order messages in batch
   * @param {Array} orderDataArray - Array of order data objects
   * @param {Object} options - Batch options
   * @returns {Promise<Object>} Batch send results
   */
  async publishOrderMessageBatch(orderDataArray, options = {}) {
    if (!Array.isArray(orderDataArray) || orderDataArray.length === 0) {
      throw new Error('orderDataArray must be a non-empty array');
    }

    if (orderDataArray.length > 10) {
      throw new Error('SQS batch size cannot exceed 10 messages');
    }

    const results = {
      successful: [],
      failed: []
    };

    // Process messages individually for better error handling
    // In production, consider using SendMessageBatchCommand for better performance
    for (const orderData of orderDataArray) {
      try {
        const result = await this.publishOrderMessage(orderData, options);
        results.successful.push(result);
      } catch (error) {
        results.failed.push({
          orderId: orderData.orderId,
          error: error.message
        });
      }
    }

    return results;
  }

  /**
   * Get queue attributes for monitoring and debugging
   * @returns {Promise<Object>} Queue attributes
   */
  async getQueueAttributes() {
    if (!this.queueUrl) {
      throw new Error('ORDER_PROCESSING_QUEUE_URL environment variable is not set');
    }

    try {
      const command = new GetQueueAttributesCommand({
        QueueUrl: this.queueUrl,
        AttributeNames: [
          'ApproximateNumberOfMessages',
          'ApproximateNumberOfMessagesNotVisible',
          'ApproximateNumberOfMessagesDelayed',
          'VisibilityTimeout',
          'MessageRetentionPeriod',
          'MaxReceiveCount'
        ]
      });

      const result = await this.client.send(command);
      return result.Attributes;
    } catch (error) {
      console.error('Failed to get queue attributes:', error.message);
      throw new Error(`Failed to get queue attributes: ${error.message}`);
    }
  }

  /**
   * Validate order data before publishing
   * @param {Object} orderData - Order data to validate
   * @returns {boolean} True if valid
   */
  validateOrderData(orderData) {
    const requiredFields = ['orderId', 'sessionId', 'items', 'totalAmount', 'customerInfo'];
    
    for (const field of requiredFields) {
      if (!orderData[field]) {
        throw new Error(`Missing required field: ${field}`);
      }
    }

    if (!Array.isArray(orderData.items) || orderData.items.length === 0) {
      throw new Error('Order must contain at least one item');
    }

    if (typeof orderData.totalAmount !== 'number' || orderData.totalAmount <= 0) {
      throw new Error('Total amount must be a positive number');
    }

    // Validate customer info structure
    const customerInfo = orderData.customerInfo;
    if (!customerInfo.name || !customerInfo.email) {
      throw new Error('Customer info must include name and email');
    }

    return true;
  }

  /**
   * Create retry configuration for failed messages
   * @param {number} maxRetries - Maximum number of retries
   * @param {number} baseDelay - Base delay in seconds
   * @returns {Object} Retry configuration
   */
  createRetryConfig(maxRetries = 3, baseDelay = 30) {
    return {
      maxRetries,
      baseDelay,
      // Exponential backoff calculation
      calculateDelay: (attempt) => Math.min(baseDelay * Math.pow(2, attempt), 900) // Max 15 minutes
    };
  }
}

// Export singleton instance
const sqsUtils = new SQSUtils();

module.exports = {
  SQSUtils,
  sqsUtils
};