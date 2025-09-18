import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem, Cart } from '@/types/cart'

interface CartStore {
  cart: Cart | null
  isLoading: boolean
  error: string | null
  
  // Actions
  setCart: (cart: Cart) => void
  addItem: (item: CartItem) => void
  removeItem: (productId: string) => void
  updateItemQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  
  // Computed values
  getTotalItems: () => number
  getTotalAmount: () => number
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      cart: null,
      isLoading: false,
      error: null,

      setCart: (cart) => set({ cart, error: null }),

      addItem: (newItem) => set((state) => {
        const currentCart = state.cart || {
          sessionId: generateSessionId(),
          items: [],
          totalAmount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          ttl: Math.floor(Date.now() / 1000) + (24 * 60 * 60) // 24 hours
        }

        const existingItemIndex = currentCart.items.findIndex(
          item => item.productId === newItem.productId
        )

        let updatedItems: CartItem[]
        if (existingItemIndex >= 0) {
          // Update existing item quantity
          updatedItems = currentCart.items.map((item, index) =>
            index === existingItemIndex
              ? { ...item, quantity: item.quantity + newItem.quantity }
              : item
          )
        } else {
          // Add new item
          updatedItems = [...currentCart.items, newItem]
        }

        const totalAmount = updatedItems.reduce(
          (sum, item) => sum + (item.price * item.quantity),
          0
        )

        const updatedCart: Cart = {
          ...currentCart,
          items: updatedItems,
          totalAmount,
          updatedAt: new Date().toISOString()
        }

        return { cart: updatedCart, error: null }
      }),

      removeItem: (productId) => set((state) => {
        if (!state.cart) return state

        const updatedItems = state.cart.items.filter(
          item => item.productId !== productId
        )

        const totalAmount = updatedItems.reduce(
          (sum, item) => sum + (item.price * item.quantity),
          0
        )

        const updatedCart: Cart = {
          ...state.cart,
          items: updatedItems,
          totalAmount,
          updatedAt: new Date().toISOString()
        }

        return { cart: updatedCart, error: null }
      }),

      updateItemQuantity: (productId, quantity) => set((state) => {
        if (!state.cart) return state

        if (quantity <= 0) {
          // Remove item if quantity is 0 or negative
          return get().removeItem(productId), state
        }

        const updatedItems = state.cart.items.map(item =>
          item.productId === productId
            ? { ...item, quantity }
            : item
        )

        const totalAmount = updatedItems.reduce(
          (sum, item) => sum + (item.price * item.quantity),
          0
        )

        const updatedCart: Cart = {
          ...state.cart,
          items: updatedItems,
          totalAmount,
          updatedAt: new Date().toISOString()
        }

        return { cart: updatedCart, error: null }
      }),

      clearCart: () => set({ cart: null, error: null }),

      setLoading: (isLoading) => set({ isLoading }),

      setError: (error) => set({ error }),

      getTotalItems: () => {
        const cart = get().cart
        return cart?.items.reduce((sum, item) => sum + item.quantity, 0) || 0
      },

      getTotalAmount: () => {
        const cart = get().cart
        return cart?.totalAmount || 0
      }
    }),
    {
      name: 'cart-storage',
      partialize: (state) => ({ cart: state.cart })
    }
  )
)

// Helper function to generate session ID
function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}