const { DynamoDBClient, UpdateItemCommand, GetItemCommand } = require('@aws-sdk/client-dynamodb');
const { Order, OrderStatus } = require('../types/order');
const { generateRequestId } = require('../utils');

// Initialize AWS clients
const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });

// Environment variables
const ORDERS_TABLE = process.env.ORDERS_TABLE_NAME || 'orders';

/**
 * Order Processor Lambda handler
 * Processes orders from SQS queue with retry logic and status updates
 */
exports.handler = async (event) => {
  const requestId = generateRequestId();
  
  console.log('Order Processor started:', JSON.stringify(event, null, 2));
  
  // Process each SQS record
  const results = [];
  
  for (const record of event.Records) {
    const result = await processOrderRecord(record, requestId);
    results.push(result);
  }
  
  // Log processing summary
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  
  console.log(`Order processing completed: ${successful} successful, ${failed} failed`);
  
  // Return results for monitoring
  return {
    statusCode: 200,
    processedCount: results.length,
    successfulCount: successful,
    failedCount: failed,
    results
  };
};

/**
 * Process individual SQS record
 */
async function processOrderRecord(record, requestId) {
  const startTime = Date.now();
  let orderId = 'unknown';
  
  try {
    // Parse message body
    const messageBody = JSON.parse(record.body);
    orderId = messageBody.orderId;
    
    console.log(`Processing order: ${orderId}`);
    
    // Validate message structure
    if (!messageBody.orderId || !messageBody.sessionId) {
      throw new Error('Invalid message format: missing orderId or sessionId');
    }
    
    // Get current order from database
    const currentOrder = await getOrderFromDatabase(orderId);
    
    if (!currentOrder) {
      throw new Error(`Order ${orderId} not found in database`);
    }
    
    // Check if order is already processed
    if (currentOrder.status === OrderStatus.COMPLETED) {
      console.log(`Order ${orderId} already completed, skipping processing`);
      return {
        success: true,
        orderId,
        status: 'already_completed',
        processingTime: Date.now() - startTime
      };
    }
    
    if (currentOrder.status === OrderStatus.FAILED) {
      console.log(`Order ${orderId} already failed, skipping processing`);
      return {
        success: true,
        orderId,
        status: 'already_failed',
        processingTime: Date.now() - startTime
      };
    }
    
    // Update order status to PROCESSING
    await updateOrderStatus(orderId, OrderStatus.PROCESSING, requestId);
    console.log(`Order ${orderId} status updated to PROCESSING`);
    
    // Simulate order processing workflow
    await processOrderWorkflow(currentOrder, messageBody, requestId);
    
    // Update order status to COMPLETED
    await updateOrderStatus(orderId, OrderStatus.COMPLETED, requestId);
    console.log(`Order ${orderId} processing completed successfully`);
    
    return {
      success: true,
      orderId,
      status: 'completed',
      processingTime: Date.now() - startTime
    };
    
  } catch (error) {
    console.error(`Error processing order ${orderId}:`, error);
    
    // Determine if this is a retryable error
    const isRetryable = isRetryableError(error);
    
    // Get retry attempt count from SQS attributes
    const receiveCount = parseInt(record.attributes?.ApproximateReceiveCount || '1');
    const maxRetries = 3;
    
    if (isRetryable && receiveCount < maxRetries) {
      console.log(`Order ${orderId} will be retried (attempt ${receiveCount}/${maxRetries})`);
      
      // Don't update status to FAILED yet, let SQS retry
      throw error; // This will cause the message to be retried
    } else {
      console.error(`Order ${orderId} failed permanently after ${receiveCount} attempts`);
      
      // Update order status to FAILED
      try {
        await updateOrderStatus(orderId, OrderStatus.FAILED, requestId);
      } catch (updateError) {
        console.error(`Failed to update order ${orderId} status to FAILED:`, updateError);
      }
      
      return {
        success: false,
        orderId,
        status: 'failed',
        error: error.message,
        retryCount: receiveCount,
        processingTime: Date.now() - startTime
      };
    }
  }
}

/**
 * Get order from DynamoDB
 */
async function getOrderFromDatabase(orderId) {
  try {
    const params = {
      TableName: ORDERS_TABLE,
      Key: {
        orderId: { S: orderId }
      }
    };
    
    const command = new GetItemCommand(params);
    const result = await dynamoClient.send(command);
    
    if (!result.Item) {
      return null;
    }
    
    return Order.fromDynamoDbItem(result.Item);
  } catch (error) {
    console.error(`Error retrieving order ${orderId}:`, error);
    throw new Error(`Failed to retrieve order: ${error.message}`);
  }
}

/**
 * Update order status in DynamoDB
 */
async function updateOrderStatus(orderId, newStatus, requestId) {
  try {
    const params = {
      TableName: ORDERS_TABLE,
      Key: {
        orderId: { S: orderId }
      },
      UpdateExpression: 'SET #status = :status, #updatedAt = :updatedAt',
      ExpressionAttributeNames: {
        '#status': 'status',
        '#updatedAt': 'updatedAt'
      },
      ExpressionAttributeValues: {
        ':status': { S: newStatus },
        ':updatedAt': { S: new Date().toISOString() }
      },
      ConditionExpression: 'attribute_exists(orderId)' // Ensure order exists
    };
    
    const command = new UpdateItemCommand(params);
    await dynamoClient.send(command);
    
    console.log(`Order ${orderId} status updated to ${newStatus}`);
  } catch (error) {
    console.error(`Error updating order ${orderId} status:`, error);
    throw new Error(`Failed to update order status: ${error.message}`);
  }
}

/**
 * Process order workflow - simulate business logic
 */
async function processOrderWorkflow(order, messageBody, requestId) {
  console.log(`Starting order workflow for order ${order.orderId}`);
  
  // Step 1: Validate order items and inventory (simulated)
  await validateOrderItems(order);
  
  // Step 2: Process payment (simulated)
  await processPayment(order);
  
  // Step 3: Reserve inventory (simulated)
  await reserveInventory(order);
  
  // Step 4: Generate shipping label (simulated)
  await generateShippingLabel(order);
  
  // Step 5: Send confirmation email (simulated)
  await sendConfirmationEmail(order);
  
  console.log(`Order workflow completed for order ${order.orderId}`);
}

/**
 * Validate order items (simulated business logic)
 */
async function validateOrderItems(order) {
  console.log(`Validating items for order ${order.orderId}`);
  
  // Simulate validation delay
  await sleep(100);
  
  // Simulate validation logic
  for (const item of order.items) {
    if (!item.productId || !item.name || item.quantity <= 0) {
      throw new Error(`Invalid item in order: ${JSON.stringify(item)}`);
    }
  }
  
  console.log(`Items validated for order ${order.orderId}`);
}

/**
 * Process payment (simulated business logic)
 */
async function processPayment(order) {
  console.log(`Processing payment for order ${order.orderId}, amount: $${(order.totalAmount / 100).toFixed(2)}`);
  
  // Simulate payment processing delay
  await sleep(200);
  
  // Simulate payment validation
  if (order.totalAmount <= 0) {
    throw new Error('Invalid payment amount');
  }
  
  // Simulate random payment failure for testing (5% chance)
  if (Math.random() < 0.05) {
    throw new Error('Payment processing failed - insufficient funds');
  }
  
  console.log(`Payment processed successfully for order ${order.orderId}`);
}

/**
 * Reserve inventory (simulated business logic)
 */
async function reserveInventory(order) {
  console.log(`Reserving inventory for order ${order.orderId}`);
  
  // Simulate inventory check delay
  await sleep(150);
  
  // Simulate inventory validation
  for (const item of order.items) {
    // Simulate random inventory shortage (2% chance per item)
    if (Math.random() < 0.02) {
      throw new Error(`Insufficient inventory for product ${item.productId}`);
    }
  }
  
  console.log(`Inventory reserved for order ${order.orderId}`);
}

/**
 * Generate shipping label (simulated business logic)
 */
async function generateShippingLabel(order) {
  console.log(`Generating shipping label for order ${order.orderId}`);
  
  // Simulate shipping label generation delay
  await sleep(100);
  
  // Validate shipping address
  if (!order.customerInfo.address.street || !order.customerInfo.address.city) {
    throw new Error('Invalid shipping address');
  }
  
  console.log(`Shipping label generated for order ${order.orderId}`);
}

/**
 * Send confirmation email (simulated business logic)
 */
async function sendConfirmationEmail(order) {
  console.log(`Sending confirmation email for order ${order.orderId} to ${order.customerInfo.email}`);
  
  // Simulate email sending delay
  await sleep(50);
  
  // Validate email address
  if (!order.customerInfo.email || !order.customerInfo.email.includes('@')) {
    throw new Error('Invalid email address');
  }
  
  console.log(`Confirmation email sent for order ${order.orderId}`);
}

/**
 * Determine if an error is retryable
 */
function isRetryableError(error) {
  const retryableErrors = [
    'ThrottlingException',
    'ProvisionedThroughputExceededException',
    'ServiceUnavailable',
    'InternalServerError',
    'RequestTimeout',
    'NetworkingError'
  ];
  
  // Check for AWS SDK error codes
  if (error.name && retryableErrors.includes(error.name)) {
    return true;
  }
  
  // Check for specific error messages that indicate transient issues
  const retryableMessages = [
    'timeout',
    'connection',
    'network',
    'throttl',
    'rate limit',
    'service unavailable',
    'internal server error'
  ];
  
  const errorMessage = error.message.toLowerCase();
  return retryableMessages.some(msg => errorMessage.includes(msg));
}

/**
 * Sleep utility for simulating processing delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}