import Link from 'next/link'
import { ProductListClient } from '@/components/ui/product-list-client'
import { Product } from '@/types/product'

// Static generation for products page
export async function generateStaticParams() {
  return []
}

// Fetch products at build time
async function getProducts(): Promise<Product[]> {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'
    const response = await fetch(`${apiUrl}/products?limit=50`, {
      next: { revalidate: 3600 } // Revalidate every hour
    })
    
    if (!response.ok) {
      console.error('Failed to fetch products:', response.statusText)
      return []
    }
    
    const data = await response.json()
    return data.data?.products || []
  } catch (error) {
    console.error('Error fetching products:', error)
    return []
  }
}

export default async function ProductsPage() {
  const products = await getProducts()

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Products</h1>
          <p className="mt-2 text-gray-600">
            Discover our amazing collection of products
          </p>
        </div>

        {/* Product List */}
        <ProductListClient products={products} />
      </main>
    </div>
  )
}