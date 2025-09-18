'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CartIcon, CartSidebar } from './cart-sidebar'

export function Header() {
  const [isCartOpen, setIsCartOpen] = useState(false)

  return (
    <>
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center">
              <Link href="/" className="text-xl font-bold text-gray-900">
                Serverless Store
              </Link>
            </div>

            {/* Navigation */}
            <nav className="hidden md:flex items-center space-x-8">
              <Link 
                href="/products" 
                className="text-gray-600 hover:text-gray-900 font-medium"
              >
                Products
              </Link>
              <Link 
                href="/cart" 
                className="text-gray-600 hover:text-gray-900 font-medium"
              >
                Cart
              </Link>
            </nav>

            {/* Cart Icon */}
            <div className="flex items-center">
              <CartIcon onClick={() => setIsCartOpen(true)} />
            </div>
          </div>
        </div>
      </header>

      {/* Cart Sidebar */}
      <CartSidebar 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
      />
    </>
  )
}