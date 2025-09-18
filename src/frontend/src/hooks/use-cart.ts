import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { cartApi } from '@/lib/api-client'
import { useCartStore } from '@/store/cart-store'
import { normalizeError, logError } from '@/lib/error-handling'
import type { Cart, CartItem } from '@/types/cart'

// Query keys for React Query
export const cartKeys = {
  all: ['cart'] as const,
  details: () => [...cartKeys.all, 'detail'] as const,
  detail: (sessionId: string) => [...cartKeys.details(), sessionId] as const,
}

// Hook to fetch cart from server
export function useCart(sessionId?: string) {
  return useQuery({
    queryKey: cartKeys.detail(sessionId || ''),
    queryFn: async () => {
      try {
        return await cartApi.get(sessionId!)
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, `useCart - ${sessionId}`)
        throw normalizedError
      }
    },
    enabled: !!sessionId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
  })
}

// Hook to sync cart with server
export function useCartSync() {
  const queryClient = useQueryClient()
  const { cart, setCart, setLoading, setError } = useCartStore()

  return useMutation({
    mutationFn: async (cartData: Cart) => {
      try {
        return await cartApi.update(cartData)
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, `useCartSync - ${cartData.sessionId}`)
        throw normalizedError
      }
    },
    onMutate: async (newCart) => {
      setLoading(true)
      
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: cartKeys.detail(newCart.sessionId) })
      
      // Snapshot the previous value
      const previousCart = queryClient.getQueryData(cartKeys.detail(newCart.sessionId))
      
      // Optimistically update to the new value
      queryClient.setQueryData(cartKeys.detail(newCart.sessionId), newCart)
      
      return { previousCart }
    },
    onSuccess: (updatedCart) => {
      setCart(updatedCart)
      setError(null)
      queryClient.setQueryData(cartKeys.detail(updatedCart.sessionId), updatedCart)
    },
    onError: (error: any, newCart, context) => {
      const normalizedError = normalizeError(error)
      
      // Rollback on error
      if (context?.previousCart) {
        queryClient.setQueryData(cartKeys.detail(newCart.sessionId), context.previousCart)
      }
      setError(normalizedError.message || 'Failed to update cart')
    },
    onSettled: () => {
      setLoading(false)
    },
  })
}

// Hook to add item to cart
export function useAddToCart() {
  const { cart, addItem } = useCartStore()
  const cartSync = useCartSync()

  return useMutation({
    mutationFn: async (item: CartItem) => {
      // Update local state first (optimistic update)
      addItem(item)
      
      // Get updated cart from store
      const updatedCart = useCartStore.getState().cart
      if (updatedCart) {
        // Sync with server
        return cartSync.mutateAsync(updatedCart)
      }
    },
    onError: (error: any) => {
      console.error('Failed to add item to cart:', error)
    },
  })
}

// Hook to remove item from cart
export function useRemoveFromCart() {
  const queryClient = useQueryClient()
  const { cart, removeItem, setError } = useCartStore()

  return useMutation({
    mutationFn: async ({ sessionId, productId }: { sessionId: string; productId: string }) => {
      try {
        // Update local state first
        removeItem(productId)
        
        // Remove from server
        await cartApi.removeItem(sessionId, productId)
        
        // Get updated cart from store
        return useCartStore.getState().cart
      } catch (error) {
        const normalizedError = normalizeError(error)
        logError(normalizedError, `useRemoveFromCart - ${sessionId}/${productId}`)
        throw normalizedError
      }
    },
    onSuccess: (updatedCart) => {
      if (updatedCart) {
        queryClient.setQueryData(cartKeys.detail(updatedCart.sessionId), updatedCart)
      }
      setError(null)
    },
    onError: (error: any) => {
      const normalizedError = normalizeError(error)
      setError(normalizedError.message || 'Failed to remove item from cart')
    },
  })
}

// Hook to update item quantity
export function useUpdateCartItem() {
  const { updateItemQuantity } = useCartStore()
  const cartSync = useCartSync()

  return useMutation({
    mutationFn: async ({ productId, quantity }: { productId: string; quantity: number }) => {
      // Update local state first
      updateItemQuantity(productId, quantity)
      
      // Get updated cart from store
      const updatedCart = useCartStore.getState().cart
      if (updatedCart) {
        // Sync with server
        return cartSync.mutateAsync(updatedCart)
      }
    },
    onError: (error: any) => {
      console.error('Failed to update cart item:', error)
    },
  })
}