import { render, screen } from '@testing-library/react'
import { ProductList } from '../product-list'
import { Product } from '@/types/product'

// Mock the ProductCard component
jest.mock('../product-card', () => ({
  ProductCard: ({ product }: { product: Product }) => (
    <div data-testid={`product-${product.id}`}>{product.name}</div>
  ),
}))

const mockProducts: Product[] = [
  {
    id: '1',
    name: 'Product 1',
    description: 'Description 1',
    price: 1999,
    category: 'electronics',
    imageUrl: 'https://example.com/product1.jpg',
    inStock: true,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z',
  },
  {
    id: '2',
    name: 'Product 2',
    description: 'Description 2',
    price: 2999,
    category: 'clothing',
    imageUrl: 'https://example.com/product2.jpg',
    inStock: false,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z',
  },
]

describe('ProductList', () => {
  it('renders products correctly', () => {
    render(<ProductList products={mockProducts} />)
    
    expect(screen.getByTestId('product-1')).toBeInTheDocument()
    expect(screen.getByTestId('product-2')).toBeInTheDocument()
    expect(screen.getByText('Product 1')).toBeInTheDocument()
    expect(screen.getByText('Product 2')).toBeInTheDocument()
  })

  it('shows loading state with skeletons', () => {
    render(<ProductList products={[]} isLoading={true} />)
    
    // Should show skeleton loaders
    const skeletons = screen.getAllByText('', { selector: '.animate-pulse' })
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('shows error state when there is an error', () => {
    const errorMessage = 'Failed to load products'
    render(<ProductList products={[]} error={errorMessage} />)
    
    expect(screen.getByText('Failed to Load Products')).toBeInTheDocument()
    expect(screen.getByText(errorMessage)).toBeInTheDocument()
    expect(screen.getByText('Try Again')).toBeInTheDocument()
  })

  it('shows empty state when no products are available', () => {
    render(<ProductList products={[]} />)
    
    expect(screen.getByText('No Products Found')).toBeInTheDocument()
    expect(screen.getByText('We couldn\'t find any products at the moment. Please check back later.')).toBeInTheDocument()
  })
})