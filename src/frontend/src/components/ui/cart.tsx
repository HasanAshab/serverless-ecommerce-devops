'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useCartStore } from '@/store/cart-store'
import { useUpdateCartItem, useRemoveFromCart } from '@/hooks/use-cart'
import { formatPrice } from '@/lib/utils'
import { LoadingSpinner } from './loading-spinner'
import type { CartItem } from '@/types/cart'

interface CartProps {
  className?: string
  showHeader?: boolean
  onCheckout?: () => void
}

export function Cart({ className = '', showHeader = true, onCheckout }: CartProps) {
  const { cart, getTotalItems, getTotalAmount } = useCartStore()
  const updateCartItem = useUpdateCartItem()
  const removeFromCart = useRemoveFromCart()
  
  const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set())
  const [removingItems, setRemovingItems] = useState<Set<string>>(new Set())

  const handleQuantityChange = async (productId: string, newQuantity: number) => {
    if (newQuantity < 0) return
    
    setUpdatingItems(prev => new Set(prev).add(productId))
    
    try {
      if (newQuantity === 0) {
        await handleRemoveItem(productId)
      } else {
        await updateCartItem.mutateAsync({ productId, quantity: newQuantity })
      }
    } catch (error) {
      console.error('Failed to update quantity:', error)
    } finally {
      setUpdatingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(productId)
        return newSet
      })
    }
  }

  const handleRemoveItem = async (productId: string) => {
    if (!cart) return
    
    setRemovingItems(prev => new Set(prev).add(productId))
    
    try {
      await removeFromCart.mutateAsync({
        sessionId: cart.sessionId,
        productId
      })
    } catch (error) {
      console.error('Failed to remove item:', error)
    } finally {
      setRemovingItems(prev => {
        const newSet = new Set(prev)
        newSet.delete(productId)
        return newSet
      })
    }
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
        {showHeader && (
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Shopping Cart</h2>
          </div>
        )}
        <div className="p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4m0 0L7 13m0 0l-1.5 6M7 13l-1.5 6m0 0h9m-9 0V19a2 2 0 002 2h7a2 2 0 002-2v-4" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Your cart is empty</h3>
          <p className="text-gray-500">Add some products to get started!</p>
        </div>
      </div>
    )
  }

  const totalItems = getTotalItems()
  const totalAmount = getTotalAmount()

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
      {showHeader && (
        <div className="px-4 py-3 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">
            Shopping Cart ({totalItems} {totalItems === 1 ? 'item' : 'items'})
          </h2>
        </div>
      )}

      {/* Cart Items */}
      <div className="divide-y divide-gray-200">
        {cart.items.map((item) => (
          <CartItemRow
            key={item.productId}
            item={item}
            isUpdating={updatingItems.has(item.productId)}
            isRemoving={removingItems.has(item.productId)}
            onQuantityChange={(quantity) => handleQuantityChange(item.productId, quantity)}
            onRemove={() => handleRemoveItem(item.productId)}
          />
        ))}
      </div>

      {/* Cart Summary */}
      <div className="px-4 py-4 border-t border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between mb-4">
          <span className="text-base font-medium text-gray-900">Total</span>
          <span className="text-xl font-semibold text-gray-900">
            ${formatPrice(totalAmount)}
          </span>
        </div>
        
        {onCheckout && (
          <button
            onClick={onCheckout}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
          >
            Proceed to Checkout
          </button>
        )}
      </div>
    </div>
  )
}

interface CartItemRowProps {
  item: CartItem
  isUpdating: boolean
  isRemoving: boolean
  onQuantityChange: (quantity: number) => void
  onRemove: () => void
}

function CartItemRow({ item, isUpdating, isRemoving, onQuantityChange, onRemove }: CartItemRowProps) {
  const itemTotal = item.price * item.quantity

  return (
    <div className={`p-4 ${isRemoving ? 'opacity-50' : ''}`}>
      <div className="flex items-start space-x-4">
        {/* Product Image Placeholder */}
        <div className="flex-shrink-0 w-16 h-16 bg-gray-100 rounded-md flex items-center justify-center">
          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        </div>

        {/* Product Details */}
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-medium text-gray-900 truncate">
            {item.name}
          </h4>
          <p className="text-sm text-gray-500 mt-1">
            ${formatPrice(item.price)} each
          </p>
        </div>

        {/* Quantity Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => onQuantityChange(item.quantity - 1)}
            disabled={isUpdating || isRemoving || item.quantity <= 1}
            className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
            </svg>
          </button>
          
          <span className="w-8 text-center text-sm font-medium">
            {isUpdating ? (
              <LoadingSpinner size="sm" />
            ) : (
              item.quantity
            )}
          </span>
          
          <button
            onClick={() => onQuantityChange(item.quantity + 1)}
            disabled={isUpdating || isRemoving}
            className="w-8 h-8 rounded-full border border-gray-300 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </button>
        </div>

        {/* Item Total */}
        <div className="text-right">
          <p className="text-sm font-medium text-gray-900">
            ${formatPrice(itemTotal)}
          </p>
          <button
            onClick={onRemove}
            disabled={isUpdating || isRemoving}
            className="text-xs text-red-600 hover:text-red-800 disabled:opacity-50 disabled:cursor-not-allowed mt-1"
          >
            {isRemoving ? 'Removing...' : 'Remove'}
          </button>
        </div>
      </div>
    </div>
  )
}