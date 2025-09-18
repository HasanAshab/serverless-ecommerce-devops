# Serverless Ecommerce Demo

A fully serverless ecommerce demonstration application built with AWS services to showcase modern cloud architecture patterns for a DevOps portfolio.

## Architecture

This application demonstrates a complete three-tier serverless architecture:

- **Web Tier**: React/Next.js frontend hosted on S3 with CloudFront CDN
- **App Tier**: Node.js Lambda functions with API Gateway and SQS
- **Data Tier**: DynamoDB tables and ElastiCache Redis for caching

## Tech Stack

### Frontend
- Next.js 14 with App Router
- TypeScript
- Tailwind CSS
- React Query for API state management
- Zustand for client-side state management

### Backend
- Node.js Lambda functions (JavaScript)
- AWS SDK v3
- DynamoDB for data persistence
- ElastiCache Redis for cart caching
- SQS for order processing

### AWS Services
- Lambda (compute)
- DynamoDB (database)
- ElastiCache Redis (caching)
- SQS (messaging)
- API Gateway (API management)
- S3 (static hosting)
- CloudFront (CDN)

## Project Structure

```
├── src/
│   ├── frontend/          # Next.js React application
│   └── backend/           # Lambda functions and services
├── package.json           # Root package.json with workspace scripts
└── README.md
```

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Install frontend dependencies:
```bash
cd src/frontend && npm install
```

3. Install backend dependencies:
```bash
cd src/backend && npm install
```

### Development

Run the frontend development server:
```bash
npm run dev:frontend
```

Run the backend development server:
```bash
npm run dev:backend
```

### Testing

Run all tests:
```bash
npm test
```

Run frontend tests:
```bash
npm run test:frontend
```

Run backend tests:
```bash
npm run test:backend
```

### Linting and Formatting

Check code formatting:
```bash
npm run format:check
```

Format code:
```bash
npm run format
```

Run linting:
```bash
npm run lint
```

## Features

- Product catalog browsing
- Product detail views
- Shopping cart management
- Checkout process simulation
- Order processing with SQS
- Responsive design
- Error handling and loading states
- Performance optimization

## Deployment

This application is designed to be deployed on AWS using serverless services. Infrastructure as Code (CDK) setup will be added in future tasks.

## License

MIT