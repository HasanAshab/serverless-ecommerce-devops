import axios, { AxiosError, AxiosResponse } from 'axios'
import type { Product } from '@/types/product'
import type { Cart, CartItem } from '@/types/cart'
import type { Order, CreateOrderRequest } from '@/types/order'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor for logging
apiClient.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`)
    return config
  },
  (error) => {
    console.error('API Request Error:', error)
    return Promise.reject(error)
  }
)

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(`API Response: ${response.status} ${response.config.url}`)
    }
    return response
  },
  (error: AxiosError) => {
    const apiError = {
      message: error.response?.data?.error?.message || error.message || 'An error occurred',
      status: error.response?.status || 500,
      code: error.response?.data?.error?.code || 'UNKNOWN_ERROR',
      isAxiosError: true,
      response: error.response,
      config: error.config
    }
    
    if (process.env.NODE_ENV === 'development') {
      console.error('API Response Error:', {
        status: apiError.status,
        message: apiError.message,
        code: apiError.code,
        url: error.config?.url,
      })
    }
    
    return Promise.reject(apiError)
  }
)

// Products API
export const productsApi = {
  getAll: async (): Promise<Product[]> => {
    const response = await apiClient.get<Product[]>('/products')
    return response.data
  },

  getById: async (id: string): Promise<Product> => {
    const response = await apiClient.get<Product>(`/products/${id}`)
    return response.data
  },
}

// Cart API
export const cartApi = {
  get: async (sessionId: string): Promise<Cart> => {
    const response = await apiClient.get<Cart>(`/cart/${sessionId}`)
    return response.data
  },

  create: async (cart: Partial<Cart>): Promise<Cart> => {
    const response = await apiClient.post<Cart>('/cart', cart)
    return response.data
  },

  update: async (cart: Cart): Promise<Cart> => {
    const response = await apiClient.post<Cart>('/cart', cart)
    return response.data
  },

  removeItem: async (sessionId: string, productId: string): Promise<void> => {
    await apiClient.delete(`/cart/${sessionId}/items/${productId}`)
  },
}

// Orders API
export const ordersApi = {
  create: async (orderData: CreateOrderRequest): Promise<Order> => {
    const response = await apiClient.post<Order>('/orders', orderData)
    return response.data
  },

  getById: async (orderId: string): Promise<Order> => {
    const response = await apiClient.get<Order>(`/orders/${orderId}`)
    return response.data
  },
}

// Error types for better TypeScript support
export interface ApiError {
  message: string
  status: number
  code: string
}

export { apiClient }