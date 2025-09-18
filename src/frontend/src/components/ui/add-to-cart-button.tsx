'use client'

import { useState } from 'react'
import { useAddToCart } from '@/hooks/use-cart'
import { LoadingSpinner } from './loading-spinner'
import type { Product } from '@/types/product'

interface AddToCartButtonProps {
  product: Product
  quantity?: number
  className?: string
  size?: 'sm' | 'md' | 'lg'
  variant?: 'primary' | 'secondary'
  disabled?: boolean
  onSuccess?: () => void
  onError?: (error: string) => void
}

export function AddToCartButton({
  product,
  quantity = 1,
  className = '',
  size = 'md',
  variant = 'primary',
  disabled = false,
  onSuccess,
  onError
}: AddToCartButtonProps) {
  const [isAdding, setIsAdding] = useState(false)
  const addToCart = useAddToCart()

  const handleAddToCart = async () => {
    if (!product.inStock || disabled || isAdding) return

    setIsAdding(true)
    
    try {
      await addToCart.mutateAsync({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity
      })
      
      onSuccess?.()
    } catch (error: any) {
      const errorMessage = error?.message || 'Failed to add item to cart'
      onError?.(errorMessage)
      console.error('Add to cart error:', error)
    } finally {
      setIsAdding(false)
    }
  }

  // Size classes
  const sizeClasses = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-base'
  }

  // Variant classes
  const variantClasses = {
    primary: product.inStock && !disabled && !isAdding
      ? 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-500'
      : 'bg-gray-300 text-gray-500 cursor-not-allowed',
    secondary: product.inStock && !disabled && !isAdding
      ? 'bg-white text-blue-600 border border-blue-600 hover:bg-blue-50 focus:ring-blue-500'
      : 'bg-gray-100 text-gray-400 border border-gray-300 cursor-not-allowed'
  }

  const isDisabled = !product.inStock || disabled || isAdding

  return (
    <button
      onClick={handleAddToCart}
      disabled={isDisabled}
      className={`
        font-medium rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2
        ${sizeClasses[size]}
        ${variantClasses[variant]}
        ${className}
      `}
    >
      {isAdding ? (
        <div className="flex items-center space-x-1">
          <LoadingSpinner size="sm" />
          <span>Adding...</span>
        </div>
      ) : !product.inStock ? (
        'Out of Stock'
      ) : (
        'Add to Cart'
      )}
    </button>
  )
}