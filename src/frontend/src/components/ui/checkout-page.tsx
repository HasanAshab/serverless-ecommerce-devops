'use client'

import Link from 'next/link'
import { useCartStore } from '@/store/cart-store'
import { CheckoutForm } from './checkout-form'
import { Cart } from './cart'

export function CheckoutPage() {
  const { cart } = useCartStore()

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <nav className="mb-4">
            <Link 
              href="/cart"
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              ← Back to Cart
            </Link>
          </nav>
          <h1 className="text-3xl font-bold text-gray-900">Checkout</h1>
          
          {/* Progress Indicator */}
          <div className="mt-6">
            <div className="flex items-center">
              <div className="flex items-center text-sm">
                <Link href="/cart" className="text-blue-600 hover:text-blue-800">
                  Cart
                </Link>
                <svg className="w-4 h-4 mx-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="text-gray-900 font-medium">Checkout</span>
                <svg className="w-4 h-4 mx-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="text-gray-400">Confirmation</span>
              </div>
            </div>
          </div>
        </div>

        {/* Checkout Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Checkout Form */}
          <div className="lg:col-span-2">
            <CheckoutForm />
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:col-span-1">
            <OrderSummary />
          </div>
        </div>
      </div>
    </div>
  )
}

function OrderSummary() {
  const { cart, getTotalItems, getTotalAmount } = useCartStore()

  if (!cart || cart.items.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
        <p className="text-gray-500 text-center py-8">Your cart is empty</p>
      </div>
    )
  }

  const totalItems = getTotalItems()
  const totalAmount = getTotalAmount()
  const estimatedTax = Math.round(totalAmount * 0.08) // 8% tax estimate
  const estimatedTotal = totalAmount + estimatedTax

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sticky top-8">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
      
      {/* Items List */}
      <div className="space-y-3 mb-4">
        {cart.items.map((item) => (
          <div key={item.productId} className="flex items-center space-x-3">
            {/* Product Image Placeholder */}
            <div className="flex-shrink-0 w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center">
              <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
            
            {/* Product Details */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {item.name}
              </p>
              <p className="text-xs text-gray-500">
                Qty: {item.quantity} × ${(item.price / 100).toFixed(2)}
              </p>
            </div>
            
            {/* Item Total */}
            <div className="text-sm font-medium text-gray-900">
              ${((item.price * item.quantity) / 100).toFixed(2)}
            </div>
          </div>
        ))}
      </div>

      <hr className="my-4" />
      
      {/* Pricing Breakdown */}
      <div className="space-y-2">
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
        
        <hr className="my-3" />
        
        <div className="flex justify-between text-lg font-semibold">
          <span>Total</span>
          <span>${(estimatedTotal / 100).toFixed(2)}</span>
        </div>
      </div>

      {/* Security Notice */}
      <div className="mt-6 p-3 bg-blue-50 rounded-md">
        <div className="flex items-start">
          <svg className="w-5 h-5 text-blue-400 mr-2 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <div>
            <p className="text-sm font-medium text-blue-800">Secure Checkout</p>
            <p className="text-xs text-blue-600 mt-1">
              This is a demo. No real payment will be processed.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}