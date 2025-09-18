import { useMutation, useQuery } from '@tanstack/react-query'
import { ordersApi } from '@/lib/api-client'
import { normalizeError, logError } from '@/lib/error-handling'
import type { Order, CreateOrderRequest } from '@/types/order'

// Query keys for React Query
export const orderKeys = {
  all: ['orders'] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
}

// Hook to fetch order by ID
export function useOrder(orderId: string) {
  return useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: async () => {
      try {
        return await ordersApi.getById(orderId)
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, `useOrder - ${orderId}`)
        throw normalizedError
      }
    },
    enabled: !!orderId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Hook to create a new order
export function useCreateOrder() {
  return useMutation({
    mutationFn: async (orderData: CreateOrderRequest) => {
      try {
        return await ordersApi.create(orderData)
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, `useCreateOrder - ${orderData.sessionId}`)
        throw normalizedError
      }
    },
    onSuccess: (order) => {
      if (process.env.NODE_ENV === 'development') {
        console.log('Order created successfully:', order.orderId)
      }
    },
    onError: (error: any) => {
      const normalizedError = normalizeError(error)
      if (process.env.NODE_ENV === 'development') {
        console.error('Failed to create order:', normalizedError)
      }
    },
  })
}