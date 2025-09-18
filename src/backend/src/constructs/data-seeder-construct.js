import { Construct } from 'constructs';
import { Function, Runtime, Code } from 'aws-cdk-lib/aws-lambda';
import { CustomResource, Duration } from 'aws-cdk-lib';
import { Provider } from 'aws-cdk-lib/custom-resources';
import { PolicyStatement, Effect } from 'aws-cdk-lib/aws-iam';
import { RetentionDays } from 'aws-cdk-lib/aws-logs';

/**
 * CDK Construct for creating a data seeder custom resource
 * This construct creates a Lambda function that seeds static product data
 * and a custom resource that triggers the seeding during deployment
 */
export class DataSeederConstruct extends Construct {
  constructor(scope, id, props) {
    super(scope, id);

    const { productsTable, environment = {} } = props;

    if (!productsTable) {
      throw new Error('productsTable is required');
    }

    // Create the data seeder Lambda function
    const dataSeederFunction = new Function(this, 'DataSeederFunction', {
      runtime: Runtime.NODEJS_20_X,
      handler: 'data-seeder.handler',
      code: Code.fromAsset('src/backend/src/functions'),
      timeout: Duration.minutes(5),
      memorySize: 256,
      environment: {
        PRODUCTS_TABLE_NAME: productsTable.tableName,
        AWS_REGION: process.env.CDK_DEFAULT_REGION || 'us-east-1',
        ...environment
      },
      logRetention: RetentionDays.ONE_WEEK,
      description: 'Lambda function for seeding static product data into DynamoDB'
    });

    // Grant the Lambda function permissions to read/write to the products table
    productsTable.grantReadWriteData(dataSeederFunction);

    // Add additional permissions for batch operations
    dataSeederFunction.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          'dynamodb:BatchWriteItem',
          'dynamodb:BatchGetItem',
          'dynamodb:Scan',
          'dynamodb:Query'
        ],
        resources: [productsTable.tableArn]
      })
    );

    // Create custom resource provider
    const provider = new Provider(this, 'DataSeederProvider', {
      onEventHandler: dataSeederFunction,
      logRetention: RetentionDays.ONE_WEEK,
      providerFunctionName: `${id}-data-seeder-provider`
    });

    // Create the custom resource that triggers data seeding
    const customResource = new CustomResource(this, 'DataSeederCustomResource', {
      serviceToken: provider.serviceToken,
      properties: {
        // Add a timestamp to force updates when needed
        Timestamp: Date.now(),
        TableName: productsTable.tableName,
        // Version can be incremented to force re-seeding
        Version: '1.0.0'
      }
    });

    // Ensure the custom resource runs after the table is created
    customResource.node.addDependency(productsTable);

    // Export references for use in other constructs
    this.dataSeederFunction = dataSeederFunction;
    this.customResource = customResource;
    this.provider = provider;
  }

  /**
   * Get the Lambda function for external access
   */
  getSeederFunction() {
    return this.dataSeederFunction;
  }

  /**
   * Get the custom resource for external access
   */
  getCustomResource() {
    return this.customResource;
  }
}