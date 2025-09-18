'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useOrder } from '@/hooks/use-orders'
import { formatPrice, formatDate } from '@/lib/utils'
import { LoadingSpinner } from './loading-spinner'
import { OrderStatus } from '@/types/order'

interface OrderStatusPageProps {
  orderId: string
}

export function OrderStatusPage({ orderId }: OrderStatusPageProps) {
  const router = useRouter()
  const { data: order, isLoading, error, refetch } = useOrder(orderId)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Redirect to home if no order ID
  useEffect(() => {
    if (!orderId) {
      router.push('/')
    }
  }, [orderId, router])

  // Auto-refresh for pending/processing orders
  useEffect(() => {
    if (order && (order.status === OrderStatus.PENDING || order.status === OrderStatus.PROCESSING)) {
      const interval = setInterval(() => {
        refetch()
      }, 30000) // Refresh every 30 seconds

      return () => clearInterval(interval)
    }
  }, [order, refetch])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await refetch()
    setIsRefreshing(false)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8">
            <div className="flex items-center justify-center">
              <LoadingSpinner size="lg" />
              <span className="ml-3 text-lg text-gray-600">Loading order status...</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Order Not Found</h2>
            <p className="text-gray-600 mb-6">
              We couldn't find the order you're looking for. Please check your order ID and try again.
            </p>
            <div className="space-x-4">
              <Link
                href="/products"
                className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors"
              >
                Continue Shopping
              </Link>
              <Link
                href="/"
                className="text-blue-600 hover:text-blue-800 font-medium"
              >
                Go Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const getStatusSteps = () => {
    const steps = [
      { key: OrderStatus.PENDING, label: 'Order Placed', description: 'Your order has been received' },
      { key: OrderStatus.PROCESSING, label: 'Processing', description: 'We are preparing your order' },
      { key: OrderStatus.COMPLETED, label: 'Completed', description: 'Your order has been processed' }
    ]

    const currentIndex = steps.findIndex(step => step.key === order.status)
    const failedIndex = order.status === OrderStatus.FAILED ? 1 : -1

    return steps.map((step, index) => ({
      ...step,
      isActive: index === currentIndex,
      isCompleted: index < currentIndex,
      isFailed: failedIndex >= 0 && index === failedIndex
    }))
  }

  const statusSteps = getStatusSteps()

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case OrderStatus.COMPLETED:
        return 'text-green-600 bg-green-100'
      case OrderStatus.PROCESSING:
        return 'text-blue-600 bg-blue-100'
      case OrderStatus.PENDING:
        return 'text-yellow-600 bg-yellow-100'
      case OrderStatus.FAILED:
        return 'text-red-600 bg-red-100'
      default:
        return 'text-gray-600 bg-gray-100'
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <nav className="mb-4">
            <Link 
              href="/products"
              className="text-blue-600 hover:text-blue-800 text-sm font-medium"
            >
              ← Continue Shopping
            </Link>
          </nav>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Order Status</h1>
              <p className="text-gray-600 mt-1">Order #{order.orderId}</p>
            </div>
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50"
            >
              {isRefreshing ? (
                <LoadingSpinner size="sm" className="mr-2" />
              ) : (
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              )}
              Refresh
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Status Progress */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-semibold text-gray-900">Order Progress</h2>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                  {order.status}
                </span>
              </div>

              {order.status === OrderStatus.FAILED ? (
                /* Failed State */
                <div className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 bg-red-100 rounded-full flex items-center justify-center">
                    <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Order Failed</h3>
                  <p className="text-gray-600 mb-4">
                    Unfortunately, there was an issue processing your order. Please contact support for assistance.
                  </p>
                  <div className="space-x-4">
                    <button className="bg-blue-600 text-white px-4 py-2 rounded-md font-medium hover:bg-blue-700 transition-colors">
                      Contact Support
                    </button>
                    <Link
                      href="/products"
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      Place New Order
                    </Link>
                  </div>
                </div>
              ) : (
                /* Progress Steps */
                <div className="space-y-4">
                  {statusSteps.map((step, index) => (
                    <div key={step.key} className="flex items-start">
                      {/* Step Icon */}
                      <div className="flex-shrink-0">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          step.isCompleted 
                            ? 'bg-green-100 text-green-600' 
                            : step.isActive 
                              ? 'bg-blue-100 text-blue-600' 
                              : 'bg-gray-100 text-gray-400'
                        }`}>
                          {step.isCompleted ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : step.isActive ? (
                            <div className="w-3 h-3 bg-current rounded-full"></div>
                          ) : (
                            <div className="w-3 h-3 border-2 border-current rounded-full"></div>
                          )}
                        </div>
                        {index < statusSteps.length - 1 && (
                          <div className={`w-0.5 h-8 mx-auto mt-2 ${
                            step.isCompleted ? 'bg-green-200' : 'bg-gray-200'
                          }`}></div>
                        )}
                      </div>

                      {/* Step Content */}
                      <div className="ml-4 min-w-0 flex-1">
                        <p className={`text-sm font-medium ${
                          step.isActive || step.isCompleted ? 'text-gray-900' : 'text-gray-500'
                        }`}>
                          {step.label}
                        </p>
                        <p className={`text-sm ${
                          step.isActive || step.isCompleted ? 'text-gray-600' : 'text-gray-400'
                        }`}>
                          {step.description}
                        </p>
                        {step.isActive && (
                          <p className="text-xs text-gray-500 mt-1">
                            Last updated: {formatDate(order.updatedAt)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Order Items */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Order Items</h2>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.productId} className="flex items-center space-x-4 py-3 border-b border-gray-100 last:border-b-0">
                    {/* Product Image Placeholder */}
                    <div className="flex-shrink-0 w-16 h-16 bg-gray-100 rounded-md flex items-center justify-center">
                      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                      </svg>
                    </div>
                    
                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900">{item.name}</h4>
                      <p className="text-sm text-gray-500">
                        Quantity: {item.quantity} × ${formatPrice(item.price)}
                      </p>
                    </div>
                    
                    {/* Item Total */}
                    <div className="text-sm font-medium text-gray-900">
                      ${formatPrice(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Shipping Information */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Shipping Information</h2>
              <div className="text-sm text-gray-600">
                <p className="font-medium text-gray-900">{order.customerInfo.name}</p>
                <p>{order.customerInfo.address.street}</p>
                <p>
                  {order.customerInfo.address.city}, {order.customerInfo.address.state} {order.customerInfo.address.zipCode}
                </p>
                <p className="mt-2">Email: {order.customerInfo.email}</p>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sticky top-8">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Order Summary</h3>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-medium">${formatPrice(order.totalAmount)}</span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-gray-600">Tax</span>
                  <span className="font-medium">${formatPrice(Math.round(order.totalAmount * 0.08))}</span>
                </div>
                
                <div className="flex justify-between">
                  <span className="text-gray-600">Shipping</span>
                  <span className="font-medium text-green-600">Free</span>
                </div>
                
                <hr className="my-3" />
                
                <div className="flex justify-between text-lg font-semibold">
                  <span>Total</span>
                  <span>${formatPrice(order.totalAmount + Math.round(order.totalAmount * 0.08))}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 space-y-3">
                <Link
                  href="/products"
                  className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 transition-colors text-center block"
                >
                  Continue Shopping
                </Link>
                
                {order.status !== OrderStatus.FAILED && (
                  <button
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="w-full bg-gray-100 text-gray-900 py-2 px-4 rounded-md font-medium hover:bg-gray-200 transition-colors disabled:opacity-50"
                  >
                    {isRefreshing ? 'Refreshing...' : 'Refresh Status'}
                  </button>
                )}
              </div>

              {/* Order Info */}
              <div className="mt-6 pt-6 border-t border-gray-200">
                <div className="text-xs text-gray-500 space-y-1">
                  <p><strong>Order ID:</strong> {order.orderId}</p>
                  <p><strong>Order Date:</strong> {formatDate(order.createdAt)}</p>
                  <p><strong>Last Updated:</strong> {formatDate(order.updatedAt)}</p>
                </div>
              </div>

              {/* Auto-refresh Notice */}
              {(order.status === OrderStatus.PENDING || order.status === OrderStatus.PROCESSING) && (
                <div className="mt-4 p-3 bg-blue-50 rounded-md">
                  <p className="text-xs text-blue-600">
                    🔄 This page automatically refreshes every 30 seconds for active orders.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}