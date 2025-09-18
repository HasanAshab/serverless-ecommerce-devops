# Design Document

## Overview

The serverless ecommerce demo application follows a modern three-tier architecture pattern using AWS managed services. The application demonstrates serverless best practices, scalability, and cost optimization while providing a complete ecommerce experience. The architecture leverages AWS Solutions Constructs for vetted patterns and implements Infrastructure as Code using AWS CDK with TypeScript.

### Key Design Principles

- **Serverless-First**: All components use managed services with automatic scaling
- **Cost Optimization**: Pay-per-use pricing model with minimal idle costs
- **Global Performance**: CDN distribution for worldwide accessibility
- **Security by Default**: Least privilege access and encryption at rest/transit
- **Observability**: Comprehensive logging and monitoring
- **Developer Experience**: Modern tooling with TypeScript and Infrastructure as Code

## Architecture

### High-Level Architecture Diagram

```mermaid
graph TB
    subgraph "Web Tier"
        CF[CloudFront CDN]
        S3[S3 Static Hosting]
        REACT[React/Next.js App]
    end
    
    subgraph "App Tier"
        APIGW[API Gateway]
        LAMBDA1[Products Lambda]
        LAMBDA2[Cart Lambda]
        LAMBDA3[Orders Lambda]
        SQS[SQS Order Queue]
        LAMBDA4[Order Processor]
    end
    
    subgraph "Data Tier"
        DDB1[Products DynamoDB]
        DDB2[Cart DynamoDB]
        DDB3[Orders DynamoDB]
        REDIS[ElastiCache Redis]
    end
    
    USER[User] --> CF
    CF --> S3
    S3 --> REACT
    REACT --> APIGW
    APIGW --> LAMBDA1
    APIGW --> LAMBDA2
    APIGW --> LAMBDA3
    LAMBDA1 --> DDB1
    LAMBDA2 --> DDB2
    LAMBDA2 --> REDIS
    LAMBDA3 --> SQS
    SQS --> LAMBDA4
    LAMBDA4 --> DDB3
```

### Service Selection Rationale

**Web Tier:**
- **S3 + CloudFront**: Static hosting with global CDN for optimal performance and cost
- **React/Next.js**: Modern frontend framework with SSG capabilities for fast loading

**App Tier:**
- **API Gateway + Lambda**: Serverless REST API with automatic scaling and pay-per-request pricing
- **SQS**: Decoupled order processing for reliability and scalability

**Data Tier:**
- **DynamoDB**: NoSQL database with single-digit millisecond latency and automatic scaling
- **ElastiCache Redis**: Session storage and cart caching for improved performance

## Components and Interfaces

### Frontend Application (React/Next.js)

**Technology Stack:**
- Next.js 14 with App Router
- TypeScript for type safety
- Tailwind CSS for styling
- React Query for API state management
- Zustand for client-side state management

**Key Components:**
- Product Catalog Page
- Product Detail Page
- Shopping Cart Component
- Checkout Form
- Order Confirmation Page

**API Integration:**
- RESTful API calls to API Gateway endpoints
- Error handling with user-friendly messages
- Loading states and optimistic updates
- Local storage for cart persistence

### API Gateway REST API

**Endpoints:**

```
GET /api/products - List all products
GET /api/products/{id} - Get product details
POST /api/cart - Create/update cart
GET /api/cart/{sessionId} - Get cart contents
DELETE /api/cart/{sessionId}/items/{productId} - Remove cart item
POST /api/orders - Submit order for processing
GET /api/orders/{orderId} - Get order status
```

**Features:**
- CORS configuration for frontend integration
- Request validation and throttling
- CloudWatch logging and metrics
- Error handling with appropriate HTTP status codes

### Lambda Functions

#### Products Service Lambda
- **Runtime**: Node.js 20.x with TypeScript
- **Purpose**: Manage product catalog operations
- **Integrations**: DynamoDB products table
- **Features**: Product listing, search, and detail retrieval

#### Cart Service Lambda
- **Runtime**: Node.js 20.x with TypeScript
- **Purpose**: Shopping cart management
- **Integrations**: DynamoDB cart table, ElastiCache Redis
- **Features**: Add/remove items, calculate totals, session management

#### Orders Service Lambda
- **Runtime**: Node.js 20.x with TypeScript
- **Purpose**: Order submission and status tracking
- **Integrations**: SQS order queue, DynamoDB orders table
- **Features**: Order validation, queue publishing, status retrieval

#### Order Processor Lambda
- **Runtime**: Node.js 20.x with TypeScript
- **Purpose**: Asynchronous order processing
- **Trigger**: SQS messages
- **Integrations**: DynamoDB orders table
- **Features**: Order fulfillment simulation, status updates

### Infrastructure Components

#### AWS Solutions Constructs Usage
- `aws-cloudfront-apigateway-lambda`: Web tier with CDN and API integration
- `aws-lambda-dynamodb`: Data access patterns for each service
- `aws-lambda-sqs`: Order processing queue integration
- `aws-lambda-elasticachememcached`: Cart caching (using Redis variant)

#### CDK Stack Organization
- **WebTierStack**: S3, CloudFront, and static hosting
- **ApiTierStack**: API Gateway, Lambda functions, and SQS
- **DataTierStack**: DynamoDB tables and ElastiCache cluster
- **MonitoringStack**: CloudWatch dashboards and alarms

## Data Models

### Product Model
```typescript
interface Product {
  id: string;              // Partition key
  name: string;
  description: string;
  price: number;           // In cents
  category: string;        // GSI partition key
  imageUrl: string;
  inStock: boolean;
  createdAt: string;       // ISO timestamp
  updatedAt: string;       // ISO timestamp
}
```

### Cart Model
```typescript
interface Cart {
  sessionId: string;       // Partition key
  items: CartItem[];
  totalAmount: number;     // In cents
  createdAt: string;
  updatedAt: string;
  ttl: number;            // TTL for automatic cleanup
}

interface CartItem {
  productId: string;
  quantity: number;
  price: number;          // Price at time of adding
  name: string;           // Cached for display
}
```

### Order Model
```typescript
interface Order {
  orderId: string;        // Partition key
  sessionId: string;      // GSI partition key
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  customerInfo: CustomerInfo;
  createdAt: string;
  updatedAt: string;
}

enum OrderStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED'
}

interface CustomerInfo {
  name: string;
  email: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
}
```

### DynamoDB Table Design

**Products Table:**
- Partition Key: `id` (string)
- GSI: `category-createdAt-index` for category browsing
- Attributes: All product fields with appropriate types

**Cart Table:**
- Partition Key: `sessionId` (string)
- TTL: `ttl` attribute for automatic cleanup (24 hours)
- Attributes: Cart items and metadata

**Orders Table:**
- Partition Key: `orderId` (string)
- GSI: `sessionId-createdAt-index` for user order history
- Attributes: Order details and status

## Error Handling

### API Error Responses

**Standard Error Format:**
```typescript
interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
  requestId: string;
}
```

**HTTP Status Codes:**
- 200: Success
- 400: Bad Request (validation errors)
- 404: Not Found (product/order not found)
- 429: Too Many Requests (rate limiting)
- 500: Internal Server Error

### Lambda Error Handling

**Retry Logic:**
- SQS integration with dead letter queues
- Exponential backoff for DynamoDB operations
- Circuit breaker pattern for external dependencies

**Logging Strategy:**
- Structured JSON logging with correlation IDs
- Error context preservation
- Performance metrics tracking

### Frontend Error Handling

**User Experience:**
- Graceful degradation for API failures
- Retry mechanisms for transient errors
- User-friendly error messages
- Offline capability with local storage fallback

## Testing Strategy

### Unit Testing
- **Frontend**: Jest + React Testing Library
- **Backend**: Jest + AWS SDK mocks
- **Coverage Target**: 80% minimum

### Integration Testing
- **API Testing**: Supertest for endpoint validation
- **Database Testing**: DynamoDB Local for integration tests
- **Queue Testing**: LocalStack for SQS simulation

### End-to-End Testing
- **Browser Testing**: Playwright for critical user journeys
- **API Testing**: Postman/Newman for API contract validation
- **Performance Testing**: Artillery for load testing

### Infrastructure Testing
- **CDK Testing**: CDK assertions for infrastructure validation
- **Security Testing**: CDK Nag for security compliance
- **Cost Testing**: AWS Cost Calculator integration

## Security Considerations

### API Security
- API Gateway throttling and rate limiting
- Request validation and sanitization
- CORS configuration for frontend domains
- CloudWatch monitoring for suspicious activity

### Data Security
- DynamoDB encryption at rest
- ElastiCache encryption in transit and at rest
- S3 bucket security with proper access policies
- Lambda environment variable encryption

### Network Security
- VPC configuration for ElastiCache
- Security groups with minimal required access
- CloudFront security headers
- WAF integration for API protection

## Performance Optimization

### Frontend Performance
- Next.js Static Site Generation (SSG) for product pages
- Image optimization with Next.js Image component
- Code splitting and lazy loading
- Service worker for caching strategies

### Backend Performance
- DynamoDB single-table design for efficient queries
- ElastiCache for frequently accessed cart data
- Lambda provisioned concurrency for consistent performance
- API Gateway caching for product catalog

### Monitoring and Observability
- CloudWatch dashboards for key metrics
- X-Ray tracing for request flow analysis
- Custom metrics for business KPIs
- Alarms for error rates and performance thresholds
