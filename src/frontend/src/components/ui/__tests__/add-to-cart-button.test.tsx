import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AddToCartButton } from '../add-to-cart-button'
import { Product } from '@/types/product'

// Mock the hooks
const mockMutateAsync = jest.fn()
jest.mock('@/hooks/use-cart', () => ({
  useAddToCart: () => ({
    mutateAsync: mockMutateAsync,
  }),
}))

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

describe('AddToCartButton', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders add to cart button for in-stock product', () => {
    render(<AddToCartButton product={mockProduct} />)
    
    expect(screen.getByRole('button', { name: /add to cart/i })).toBeInTheDocument()
    expect(screen.getByRole('button')).not.toBeDisabled()
  })

  it('shows out of stock state when product is not in stock', () => {
    const outOfStockProduct = { ...mockProduct, inStock: false }
    render(<AddToCartButton product={outOfStockProduct} />)
    
    expect(screen.getByText('Out of Stock')).toBeInTheDocument()
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('calls addToCart when button is clicked', async () => {
    mockMutateAsync.mockResolvedValue({})
    
    render(<AddToCartButton product={mockProduct} />)
    
    const button = screen.getByRole('button', { name: /add to cart/i })
    fireEvent.click(button)
    
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        productId: '1',
        name: 'Test Product',
        price: 2999,
        quantity: 1
      })
    })
  })

  it('shows loading state while adding to cart', async () => {
    mockMutateAsync.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)))
    
    render(<AddToCartButton product={mockProduct} />)
    
    const button = screen.getByRole('button', { name: /add to cart/i })
    fireEvent.click(button)
    
    expect(screen.getByText('Adding...')).toBeInTheDocument()
    expect(button).toBeDisabled()
  })

  it('calls onSuccess callback when add to cart succeeds', async () => {
    const mockOnSuccess = jest.fn()
    mockMutateAsync.mockResolvedValue({})
    
    render(<AddToCartButton product={mockProduct} onSuccess={mockOnSuccess} />)
    
    const button = screen.getByRole('button', { name: /add to cart/i })
    fireEvent.click(button)
    
    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalled()
    })
  })

  it('calls onError callback when add to cart fails', async () => {
    const mockOnError = jest.fn()
    const error = new Error('Failed to add to cart')
    mockMutateAsync.mockRejectedValue(error)
    
    render(<AddToCartButton product={mockProduct} onError={mockOnError} />)
    
    const button = screen.getByRole('button', { name: /add to cart/i })
    fireEvent.click(button)
    
    await waitFor(() => {
      expect(mockOnError).toHaveBeenCalledWith('Failed to add to cart')
    })
  })

  it('applies different sizes correctly', () => {
    const { rerender } = render(<AddToCartButton product={mockProduct} size="sm" />)
    expect(screen.getByRole('button')).toHaveClass('px-2', 'py-1', 'text-xs')
    
    rerender(<AddToCartButton product={mockProduct} size="lg" />)
    expect(screen.getByRole('button')).toHaveClass('px-4', 'py-2', 'text-base')
  })

  it('applies different variants correctly', () => {
    const { rerender } = render(<AddToCartButton product={mockProduct} variant="primary" />)
    expect(screen.getByRole('button')).toHaveClass('bg-blue-600', 'text-white')
    
    rerender(<AddToCartButton product={mockProduct} variant="secondary" />)
    expect(screen.getByRole('button')).toHaveClass('bg-white', 'text-blue-600', 'border-blue-600')
  })
})