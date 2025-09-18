/**
 * Performance monitoring utilities for Lambda functions
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = new Map();
  }

  /**
   * Start timing an operation
   */
  startTimer(operationName) {
    this.metrics.set(operationName, {
      startTime: Date.now(),
      endTime: null,
      duration: null
    });
    return operationName;
  }

  /**
   * End timing an operation
   */
  endTimer(operationName) {
    const metric = this.metrics.get(operationName);
    if (!metric) {
      console.warn(`Timer not found for operation: ${operationName}`);
      return null;
    }

    metric.endTime = Date.now();
    metric.duration = metric.endTime - metric.startTime;
    
    this.logMetric(operationName, metric);
    return metric.duration;
  }

  /**
   * Log performance metric
   */
  logMetric(operationName, metric) {
    const { duration } = metric;
    
    // Log to CloudWatch
    console.log(JSON.stringify({
      type: 'PERFORMANCE_METRIC',
      operation: operationName,
      duration,
      timestamp: new Date().toISOString()
    }));

    // Log warnings for slow operations
    if (duration > 1000) {
      console.warn(JSON.stringify({
        type: 'SLOW_OPERATION',
        operation: operationName,
        duration,
        threshold: 1000,
        timestamp: new Date().toISOString()
      }));
    }
  }

  /**
   * Get all metrics
   */
  getAllMetrics() {
    const result = {};
    for (const [operation, metric] of this.metrics.entries()) {
      result[operation] = {
        duration: metric.duration,
        startTime: metric.startTime,
        endTime: metric.endTime
      };
    }
    return result;
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.metrics.clear();
  }

  /**
   * Create a CloudWatch custom metric
   */
  static createCloudWatchMetric(metricName, value, unit = 'Milliseconds', namespace = 'ECommerce/API') {
    // In a real implementation, you would use AWS SDK to put metric data
    console.log(JSON.stringify({
      type: 'CLOUDWATCH_METRIC',
      namespace,
      metricName,
      value,
      unit,
      timestamp: new Date().toISOString()
    }));
  }

  /**
   * Monitor DynamoDB operation performance
   */
  static monitorDynamoDBOperation(operation, result, startTime) {
    const duration = Date.now() - startTime;
    const itemCount = result.Items ? result.Items.length : (result.Item ? 1 : 0);
    const scannedCount = result.ScannedCount || 0;
    const consumedCapacity = result.ConsumedCapacity;

    const metric = {
      type: 'DYNAMODB_OPERATION',
      operation,
      duration,
      itemCount,
      scannedCount,
      consumedCapacity,
      efficiency: scannedCount > 0 ? (itemCount / scannedCount) * 100 : 100,
      timestamp: new Date().toISOString()
    };

    console.log(JSON.stringify(metric));

    // Create CloudWatch metrics
    this.createCloudWatchMetric(`DynamoDB.${operation}.Duration`, duration);
    this.createCloudWatchMetric(`DynamoDB.${operation}.ItemCount`, itemCount, 'Count');
    
    if (scannedCount > 0) {
      this.createCloudWatchMetric(`DynamoDB.${operation}.ScannedCount`, scannedCount, 'Count');
      this.createCloudWatchMetric(`DynamoDB.${operation}.Efficiency`, metric.efficiency, 'Percent');
    }

    return metric;
  }

  /**
   * Monitor API Gateway response performance
   */
  static monitorAPIResponse(endpoint, statusCode, responseSize, duration) {
    const metric = {
      type: 'API_RESPONSE',
      endpoint,
      statusCode,
      responseSize,
      duration,
      timestamp: new Date().toISOString()
    };

    console.log(JSON.stringify(metric));

    // Create CloudWatch metrics
    this.createCloudWatchMetric(`API.${endpoint}.Duration`, duration);
    this.createCloudWatchMetric(`API.${endpoint}.ResponseSize`, responseSize, 'Bytes');
    this.createCloudWatchMetric(`API.${endpoint}.StatusCode.${statusCode}`, 1, 'Count');

    return metric;
  }
}

module.exports = {
  PerformanceMonitor
};