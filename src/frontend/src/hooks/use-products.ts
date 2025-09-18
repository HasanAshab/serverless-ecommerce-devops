import { useQuery, useQueryClient } from '@tanstack/react-query'
import { productsApi } from '@/lib/api-client'
import { normalizeError, logError } from '@/lib/error-handling'
import { cacheConfig, performanceUtils } from '@/lib/performance-config'
import type { Product } from '@/types/product'

// Query keys for React Query
export const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (filters: Record<string, any>) => [...productKeys.lists(), { filters }] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
}

// Hook to fetch all products
export function useProducts() {
  return useQuery({
    queryKey: productKeys.lists(),
    queryFn: performanceUtils.measurePerformance('fetchProducts', async () => {
      try {
        return await productsApi.getAll()
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, 'useProducts')
        throw normalizedError
      }
    }),
    staleTime: cacheConfig.staleTime.products,
    gcTime: cacheConfig.cacheTime.products,
    // Enable background refetch for better UX
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    // Retry configuration
    retry: (failureCount, error: any) => {
      // Don't retry on 4xx errors
      if (error?.status >= 400 && error?.status < 500) {
        return false
      }
      return failureCount < 3
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)
  })
}

// Hook to fetch a single product by ID
export function useProduct(id: string) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: performanceUtils.measurePerformance(`fetchProduct-${id}`, async () => {
      try {
        return await productsApi.getById(id)
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, `useProduct - ${id}`)
        throw normalizedError
      }
    }),
    enabled: !!id,
    staleTime: cacheConfig.staleTime.productDetail,
    gcTime: cacheConfig.cacheTime.productDetail,
    // Enable background refetch for better UX
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    // Retry configuration
    retry: (failureCount, error: any) => {
      // Don't retry on 4xx errors
      if (error?.status >= 400 && error?.status < 500) {
        return false
      }
      return failureCount < 3
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000)
  })
}

// Hook to prefetch products (useful for hover effects)
export function usePrefetchProduct() {
  const queryClient = useQueryClient()

  return (id: string) => {
    queryClient.prefetchQuery({
      queryKey: productKeys.detail(id),
      queryFn: performanceUtils.measurePerformance(`prefetchProduct-${id}`, async () => {
        try {
          return await productsApi.getById(id)
        } catch (error) {
          const normalizedError = normalizeError(error)
          logError(normalizedError, `usePrefetchProduct - ${id}`)
          throw normalizedError
        }
      }),
      staleTime: cacheConfig.staleTime.productDetail,
    })
  }
}