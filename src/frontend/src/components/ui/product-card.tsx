'use client'

import Link from 'next/link'
import Image from 'next/image'
import { Product } from '@/types/product'
import { formatPrice } from '@/lib/utils'
import { AddToCartButton } from './add-to-cart-button'
import { usePrefetchProduct } from '@/hooks/use-products'

interface ProductCardProps {
  product: Product
  onAddToCart?: (product: Product) => void
  isAddingToCart?: boolean
}

export function ProductCard({ product, onAddToCart, isAddingToCart = false }: ProductCardProps) {
  const prefetchProduct = usePrefetchProduct()
  
  const handleAddToCartSuccess = () => {
    onAddToCart?.(product)
  }

  const handleMouseEnter = () => {
    // Prefetch product details on hover for better UX
    prefetchProduct(product.id)
  }

  return (
    <div 
      className="group relative bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow duration-200"
      onMouseEnter={handleMouseEnter}
    >
      <Link href={`/products/${product.id}`} className="block">
        {/* Product Image */}
        <div className="aspect-square w-full overflow-hidden rounded-t-lg bg-gray-100">
          <Image
            src={product.imageUrl}
            alt={product.name}
            width={300}
            height={300}
            className="h-full w-full object-cover object-center group-hover:scale-105 transition-transform duration-200"
            loading="lazy"
            placeholder="blur"
            blurDataURL="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCdABmX/9k="
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            onError={(e) => {
              // Fallback to placeholder if image fails to load
              const target = e.target as HTMLImageElement
              target.src = '/placeholder-product.svg'
            }}
          />
          
          {/* Stock Status Badge */}
          {!product.inStock && (
            <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-medium px-2 py-1 rounded">
              Out of Stock
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="p-4">
          <div className="mb-2">
            <h3 className="text-sm font-medium text-gray-900 line-clamp-2 group-hover:text-blue-600 transition-colors">
              {product.name}
            </h3>
            <p className="text-xs text-gray-500 mt-1 capitalize">
              {product.category}
            </p>
          </div>

          <p className="text-sm text-gray-600 line-clamp-2 mb-3">
            {product.description}
          </p>

          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold text-gray-900">
              ${formatPrice(product.price)}
            </span>
            
            <div onClick={(e) => e.preventDefault()}>
              <AddToCartButton
                product={product}
                size="sm"
                onSuccess={handleAddToCartSuccess}
              />
            </div>
          </div>
        </div>
      </Link>
    </div>
  )
}