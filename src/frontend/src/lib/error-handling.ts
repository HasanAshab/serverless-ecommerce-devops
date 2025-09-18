import type { ApiError } from '@/types/api'

/**
 * Enhanced error handling utilities for API responses
 */

export interface AppError {
  message: string
  code: string
  status?: number
  details?: any
}

/**
 * Transforms various error types into a consistent AppError format
 */
export function normalizeError(error: unknown): AppError {
  // Handle API errors from our backend
  if (isApiError(error)) {
    return {
      message: error.message,
      code: error.code,
      status: error.status,
      details: error.details
    }
  }

  // Handle axios errors
  if (isAxiosError(error)) {
    return {
      message: error.response?.data?.error?.message || error.message || 'Network error occurred',
      code: error.response?.data?.error?.code || 'NETWORK_ERROR',
      status: error.response?.status || 500,
      details: error.response?.data
    }
  }

  // Handle network errors
  if (error instanceof TypeError && error.message.includes('fetch')) {
    return {
      message: 'Unable to connect to server. Please check your internet connection.',
      code: 'NETWORK_ERROR',
      status: 0
    }
  }

  // Handle generic errors
  if (error instanceof Error) {
    return {
      message: error.message || 'An unexpected error occurred',
      code: 'UNKNOWN_ERROR',
      status: 500
    }
  }

  // Handle string errors
  if (typeof error === 'string') {
    return {
      message: error,
      code: 'UNKNOWN_ERROR',
      status: 500
    }
  }

  // Fallback for unknown error types
  return {
    message: 'An unexpected error occurred',
    code: 'UNKNOWN_ERROR',
    status: 500
  }
}

/**
 * Type guard to check if error is our API error format
 */
function isApiError(error: unknown): error is AppError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    'code' in error &&
    typeof (error as any).message === 'string' &&
    typeof (error as any).code === 'string'
  )
}

/**
 * Type guard to check if error is an axios error
 */
function isAxiosError(error: unknown): error is any {
  return (
    typeof error === 'object' &&
    error !== null &&
    'isAxiosError' in error &&
    (error as any).isAxiosError === true
  )
}

/**
 * Gets user-friendly error messages for common error codes
 */
export function getUserFriendlyMessage(error: AppError): string {
  switch (error.code) {
    case 'NETWORK_ERROR':
      return 'Unable to connect to server. Please check your internet connection and try again.'
    
    case 'PRODUCT_NOT_FOUND':
      return 'The product you\'re looking for could not be found.'
    
    case 'CART_NOT_FOUND':
      return 'Your shopping cart could not be found. Please refresh the page.'
    
    case 'ORDER_NOT_FOUND':
      return 'The order you\'re looking for could not be found.'
    
    case 'VALIDATION_ERROR':
      return error.message || 'Please check your input and try again.'
    
    case 'RATE_LIMIT_EXCEEDED':
      return 'Too many requests. Please wait a moment and try again.'
    
    case 'SERVER_ERROR':
      return 'A server error occurred. Please try again later.'
    
    case 'TIMEOUT_ERROR':
      return 'The request timed out. Please try again.'
    
    default:
      return error.message || 'An unexpected error occurred. Please try again.'
  }
}

/**
 * Determines if an error should trigger a retry
 */
export function shouldRetry(error: AppError, attemptCount: number): boolean {
  // Don't retry client errors (4xx)
  if (error.status && error.status >= 400 && error.status < 500) {
    return false
  }

  // Don't retry after 3 attempts
  if (attemptCount >= 3) {
    return false
  }

  // Retry on network errors and server errors
  return ['NETWORK_ERROR', 'SERVER_ERROR', 'TIMEOUT_ERROR'].includes(error.code)
}

/**
 * Gets retry delay in milliseconds with exponential backoff
 */
export function getRetryDelay(attemptCount: number): number {
  return Math.min(1000 * Math.pow(2, attemptCount), 10000) // Max 10 seconds
}

/**
 * Error logging utility
 */
export function logError(error: AppError, context?: string) {
  const logData = {
    message: error.message,
    code: error.code,
    status: error.status,
    context,
    timestamp: new Date().toISOString(),
    userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'server',
    url: typeof window !== 'undefined' ? window.location.href : 'server'
  }

  // In development, log to console
  if (process.env.NODE_ENV === 'development') {
    console.error('App Error:', logData)
  }

  // In production, you would send this to your logging service
  // Example: sendToLoggingService(logData)
}

/**
 * Creates a toast-friendly error message
 */
export function createToastError(error: AppError) {
  return {
    title: 'Error',
    description: getUserFriendlyMessage(error),
    variant: 'destructive' as const,
    duration: 5000
  }
}