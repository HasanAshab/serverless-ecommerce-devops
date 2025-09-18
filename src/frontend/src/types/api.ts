export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
  requestId: string;
}

export interface ApiResponse<T> {
  data?: T;
  error?: ApiError;
  success: boolean;
}

export interface PaginationParams {
  limit?: number;
  nextToken?: string;
}

export interface FilterParams {
  category?: string;
  inStock?: boolean;
  minPrice?: number;
  maxPrice?: number;
}

export enum HttpStatusCode {
  OK = 200,
  CREATED = 201,
  BAD_REQUEST = 400,
  NOT_FOUND = 404,
  TOO_MANY_REQUESTS = 429,
  INTERNAL_SERVER_ERROR = 500
}

export interface ApiHeaders {
  'Content-Type': string;
  'X-Request-ID'?: string;
  'X-Session-ID'?: string;
}