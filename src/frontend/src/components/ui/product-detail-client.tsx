'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAddToCart } from '@/hooks/use-cart'
import { useToast } from '@/components/ui/toast'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { Product } from '@/types/product'

interface ProductDetailClientProps {
  product: Product
}

export function ProductDetailClient({ product }: ProductDetailClientProps) {
  const router = useRouter()
  const addToCartMutation = useAddToCart()
  const { addToast } = useToast()
  
  const [quantity, setQuantity] = useState(1)
  const [isAddingToCart, setIsAddingToCart] = useState(false)

  const handleAddToCart = async () => {
    if (!product) return
    
    setIsAddingToCart(true)
    try {
      await addToCartMutation.mutateAsync({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity
      })
      
      addToast({
        title: 'Added to Cart',
        description: `${quantity} × ${product.name} added to your cart`,
        variant: 'success',
        duration: 3000
      })
    } catch (error: any) {
      addToast({
        title: 'Error',
        description: error.message || 'Failed to add item to cart',
        variant: 'destructive'
      })
    } finally {
      setIsAddingToCart(false)
    }
  }

  const handleQuantityChange = (newQuantity: number) => {
    if (newQuantity >= 1 && newQuantity <= 10) {
      setQuantity(newQuantity)
    }
  }

  return (
    <>
      {/* Add to Cart Section */}
      <div className="mt-10 flex flex-col sm:flex-row sm:items-center">
        <div className="flex items-center mb-4 sm:mb-0 sm:mr-6">
          <label htmlFor="quantity" className="text-sm font-medium text-gray-900 mr-3">
            Quantity:
          </label>
          <div className="flex items-center border border-gray-300 rounded-md">
            <button
              type="button"
              onClick={() => handleQuantityChange(quantity - 1)}
              disabled={quantity <= 1}
              className="p-2 text-gray-400 hover:text-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
              </svg>
            </button>
            <input
              type="number"
              id="quantity"
              min="1"
              max="10"
              value={quantity}
              onChange={(e) => handleQuantityChange(parseInt(e.target.value) || 1)}
              className="w-16 text-center border-0 py-2 text-sm focus:ring-0"
            />
            <button
              type="button"
              onClick={() => handleQuantityChange(quantity + 1)}
              disabled={quantity >= 10}
              className="p-2 text-gray-400 hover:text-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!product.inStock || isAddingToCart}
          className={`
            flex-1 sm:flex-none px-8 py-3 border border-transparent text-base font-medium rounded-md
            ${product.inStock && !isAddingToCart
              ? 'text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2'
              : 'text-gray-500 bg-gray-300 cursor-not-allowed'
            }
          `}
        >
          {isAddingToCart ? (
            <div className="flex items-center justify-center space-x-2">
              <LoadingSpinner size="sm" />
              <span>Adding to Cart...</span>
            </div>
          ) : product.inStock ? (
            'Add to Cart'
          ) : (
            'Out of Stock'
          )}
        </button>
      </div>

      {/* Additional Actions */}
      <div className="mt-6 flex space-x-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="text-sm font-medium text-primary-600 hover:text-primary-500"
        >
          ← Back to Products
        </button>
      </div>
    </>
  )
}