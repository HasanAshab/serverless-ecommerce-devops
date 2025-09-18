'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useCartStore } from '@/store/cart-store'
import { Cart } from './cart'

export function CartPage() {
  const router = useRouter()
  const { cart } = useCartStore()

  const handleCheckout = () => {
    router.push('/checkout')
  }

  const handleContinueShopping = () => {
    router.push('/products')
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Shopping Cart</h1>
          <nav className="mt-4">
            <Link 
              href="/products"
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              ← Continue Shopping
            </Link>
          </nav>
        </div>

        {/* Cart Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-2">
            <Cart 
              showHeader={false}
              onCheckout={handleCheckout}
            />
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <OrderSummary onCheckout={handleCheckout} />
          </div>
        </div>

        {/* Continue Shopping */}
        {cart && cart.items.length > 0 && (
          <div className="mt-8 text-center">
            <button
              onClick={handleContinueShopping}
              className="text-blue-600 hover:text-blue-800 font-medium"
            >
              Continue Shopping
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function OrderSummary({ onCheckout }: { onCheckout: () => void }) {
  const { cart, getTotalItems, getTotalAmount } = useCartStore()

  if (!cart || cart.items.length === 0) {
    return null
  }

  const totalItems = getTotalItems()
  const totalAmount = getTotalAmount()
  const estimatedTax = Math.round(totalAmount * 0.08) // 8% tax estimate
  const estimatedTotal = totalAmount + estimatedTax

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sticky top-8">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
      
      <div className="space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">
            Subtotal ({totalItems} {totalItems === 1 ? 'item' : 'items'})
          </span>
          <span className="font-medium">${(totalAmount / 100).toFixed(2)}</span>
        </div>
        
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Estimated Tax</span>
          <span className="font-medium">${(estimatedTax / 100).toFixed(2)}</span>
        </div>
        
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Shipping</span>
          <span className="font-medium text-green-600">Free</span>
        </div>
        
        <hr className="my-4" />
        
        <div className="flex justify-between text-lg font-semibold">
          <span>Total</span>
          <span>${(estimatedTotal / 100).toFixed(2)}</span>
        </div>
      </div>

      <button
        onClick={onCheckout}
        className="w-full mt-6 bg-blue-600 text-white py-3 px-4 rounded-md font-medium hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
      >
        Proceed to Checkout
      </button>

      <div className="mt-4 text-center">
        <p className="text-xs text-gray-500">
          Secure checkout powered by demo payment processing
        </p>
      </div>
    </div>
  )
}