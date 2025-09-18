import { render, screen, fireEvent } from '@testing-library/react'
import { ProductCard } from '../product-card'
import { Product } from '@/types/product'

// Mock the hooks
jest.mock('@/hooks/use-cart', () => ({
  useCart: () => ({
    addItem: jest.fn(),
  }),
}))

// Mock Next.js components
jest.mock('next/link', () => {
  return function MockLink({ children, href }: { children: React.ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  }
})

jest.mock('next/image', () => {
  return function MockImage({ src, alt, ...props }: any) {
    return <img src={src} alt={alt} {...props} />
  }
})

const mockProduct: Product = {
  id: '1',
  name: 'Test Product',
  description: 'This is a test product description',
  price: 2999, // $29.99
  category: 'electronics',
  imageUrl: 'https://example.com/product.jpg',
  inStock: true,
  createdAt: '2023-01-01T00:00:00Z',
  updatedAt: '2023-01-01T00:00:00Z',
}

describe('ProductCard', () => {
  it('renders product information correctly', () => {
    render(<ProductCard product={mockProduct} />)
    
    expect(screen.getByText('Test Product')).toBeInTheDocument()
    expect(screen.getByText('This is a test product description')).toBeInTheDocument()
    expect(screen.getByText('$29.99')).toBeInTheDocument()
    expect(screen.getByText('electronics')).toBeInTheDocument()
    expect(screen.getByText('Add to Cart')).toBeInTheDocument()
  })

  it('shows out of stock state when product is not in stock', () => {
    const outOfStockProduct = { ...mockProduct, inStock: false }
    render(<ProductCard product={outOfStockProduct} />)
    
    expect(screen.getByText('Out of Stock')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /out of stock/i })).toBeDisabled()
  })

  it('calls onAddToCart when add to cart button is clicked', () => {
    const mockOnAddToCart = jest.fn()
    render(<ProductCard product={mockProduct} onAddToCart={mockOnAddToCart} />)
    
    const addToCartButton = screen.getByRole('button', { name: /add to cart/i })
    fireEvent.click(addToCartButton)
    
    expect(mockOnAddToCart).toHaveBeenCalledWith(mockProduct)
  })

  it('shows loading state when adding to cart', () => {
    render(<ProductCard product={mockProduct} isAddingToCart={true} />)
    
    expect(screen.getByText('Adding...')).toBeInTheDocument()
    expect(screen.getByRole('button')).toBeDisabled()
  })
})