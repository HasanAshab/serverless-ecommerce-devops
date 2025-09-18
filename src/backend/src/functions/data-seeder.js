import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, BatchWriteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Initialize DynamoDB client
const client = new DynamoDBClient({
  region: process.env.AWS_REGION || 'us-east-1'
});
const docClient = DynamoDBDocumentClient.from(client);

/**
 * Lambda handler for seeding static product data
 * This function is triggered by CDK custom resource during deployment
 */
export const handler = async (event, context) => {
  console.log('Data seeder Lambda triggered:', JSON.stringify(event, null, 2));
  
  const tableName = process.env.PRODUCTS_TABLE_NAME;
  
  if (!tableName) {
    throw new Error('PRODUCTS_TABLE_NAME environment variable is required');
  }

  try {
    // Handle CDK custom resource lifecycle events
    if (event.RequestType === 'Delete') {
      console.log('Delete request - cleaning up seeded data');
      await clearProductData(tableName);
      await sendResponse(event, context, 'SUCCESS', { message: 'Data cleared successfully' });
      return;
    }

    if (event.RequestType === 'Create' || event.RequestType === 'Update') {
      console.log(`${event.RequestType} request - seeding product data`);
      
      // Check if data already exists (for Update requests)
      const existingCount = await getProductCount(tableName);
      console.log(`Found ${existingCount} existing products`);
      
      if (existingCount === 0 || event.RequestType === 'Update') {
        await seedProductData(tableName);
        console.log('Product data seeded successfully');
      } else {
        console.log('Product data already exists, skipping seed');
      }
      
      await sendResponse(event, context, 'SUCCESS', { 
        message: 'Data seeding completed',
        productsSeeded: existingCount === 0 ? 12 : 0
      });
      return;
    }

    // Fallback for direct Lambda invocation (not CDK custom resource)
    console.log('Direct Lambda invocation - seeding product data');
    await seedProductData(tableName);
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        message: 'Product data seeded successfully',
        timestamp: new Date().toISOString()
      })
    };

  } catch (error) {
    console.error('Error in data seeder:', error);
    
    // Send failure response for CDK custom resource
    if (event.RequestType) {
      await sendResponse(event, context, 'FAILED', { 
        message: error.message,
        error: error.stack 
      });
      return;
    }
    
    // Return error for direct invocation
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: 'Failed to seed product data',
        message: error.message
      })
    };
  }
};

/**
 * Seed product data from JSON file into DynamoDB
 */
async function seedProductData(tableName) {
  try {
    // Load sample products from JSON file
    const dataPath = join(__dirname, '../../data/sample-products.json');
    const productsData = JSON.parse(readFileSync(dataPath, 'utf8'));
    
    console.log(`Loading ${productsData.length} products from ${dataPath}`);
    
    // Batch write products to DynamoDB (max 25 items per batch)
    const batchSize = 25;
    const batches = [];
    
    for (let i = 0; i < productsData.length; i += batchSize) {
      const batch = productsData.slice(i, i + batchSize);
      batches.push(batch);
    }
    
    for (const [index, batch] of batches.entries()) {
      console.log(`Processing batch ${index + 1}/${batches.length} with ${batch.length} items`);
      
      const putRequests = batch.map(product => ({
        PutRequest: {
          Item: {
            ...product,
            // Ensure timestamps are properly formatted
            createdAt: product.createdAt || new Date().toISOString(),
            updatedAt: product.updatedAt || new Date().toISOString()
          }
        }
      }));
      
      const command = new BatchWriteCommand({
        RequestItems: {
          [tableName]: putRequests
        }
      });
      
      await docClient.send(command);
      console.log(`Batch ${index + 1} written successfully`);
    }
    
    console.log(`Successfully seeded ${productsData.length} products`);
    
  } catch (error) {
    console.error('Error seeding product data:', error);
    throw error;
  }
}

/**
 * Get count of existing products in the table
 */
async function getProductCount(tableName) {
  try {
    const command = new ScanCommand({
      TableName: tableName,
      Select: 'COUNT'
    });
    
    const result = await docClient.send(command);
    return result.Count || 0;
    
  } catch (error) {
    console.error('Error getting product count:', error);
    return 0;
  }
}

/**
 * Clear all product data from the table
 */
async function clearProductData(tableName) {
  try {
    // Scan to get all items
    const scanCommand = new ScanCommand({
      TableName: tableName,
      ProjectionExpression: 'id'
    });
    
    const result = await docClient.send(scanCommand);
    
    if (!result.Items || result.Items.length === 0) {
      console.log('No products to clear');
      return;
    }
    
    // Delete items in batches
    const batchSize = 25;
    const batches = [];
    
    for (let i = 0; i < result.Items.length; i += batchSize) {
      const batch = result.Items.slice(i, i + batchSize);
      batches.push(batch);
    }
    
    for (const batch of batches) {
      const deleteRequests = batch.map(item => ({
        DeleteRequest: {
          Key: { id: item.id }
        }
      }));
      
      const command = new BatchWriteCommand({
        RequestItems: {
          [tableName]: deleteRequests
        }
      });
      
      await docClient.send(command);
    }
    
    console.log(`Cleared ${result.Items.length} products`);
    
  } catch (error) {
    console.error('Error clearing product data:', error);
    throw error;
  }
}

/**
 * Send response to CloudFormation for custom resource
 */
async function sendResponse(event, context, responseStatus, responseData) {
  const responseBody = JSON.stringify({
    Status: responseStatus,
    Reason: `See CloudWatch Log Stream: ${context.logStreamName}`,
    PhysicalResourceId: context.logStreamName,
    StackId: event.StackId,
    RequestId: event.RequestId,
    LogicalResourceId: event.LogicalResourceId,
    Data: responseData
  });

  console.log('Response body:', responseBody);

  const parsedUrl = new URL(event.ResponseURL);
  const options = {
    method: 'PUT',
    headers: {
      'Content-Type': '',
      'Content-Length': responseBody.length
    }
  };

  try {
    const response = await fetch(event.ResponseURL, {
      ...options,
      body: responseBody
    });
    
    console.log('Response sent successfully:', response.status);
  } catch (error) {
    console.error('Error sending response:', error);
    throw error;
  }
}