'use client'

import { useState } from 'react'
import { useAddToCart } from '@/hooks/use-cart'
import { useToast } from '@/components/ui/toast'
import { ProductList } from '@/components/ui/product-list'
import { Product } from '@/types/product'

interface ProductListClientProps {
  products: Product[]
}

export function ProductListClient({ products }: ProductListClientProps) {
  const addToCartMutation = useAddToCart()
  const { addToast } = useToast()
  const [addingToCartId, setAddingToCartId] = useState<string | null>(null)

  const handleAddToCart = async (product: Product) => {
    setAddingToCartId(product.id)
    try {
      await addToCartMutation.mutateAsync({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: 1
      })
      
      addToast({
        title: 'Added to Cart',
        description: `${product.name} has been added to your cart`,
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
      setAddingToCartId(null)
    }
  }

  return (
    <ProductList
      products={products}
      isLoading={false}
      error={null}
      onAddToCart={handleAddToCart}
      addingToCartId={addingToCartId}
    />
  )
}