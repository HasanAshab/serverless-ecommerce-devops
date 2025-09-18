import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { Cart } from '../cart'
import { CartItem } from '@/types/cart'

// Mock the store and hooks
const mockCart = {
  sessionId: 'test-session',
  items: [
    {
      productId: '1',
      name: 'Test Product 1',
      price: 2999,
      quantity: 2
    },
    {
      productId: '2',
      name: 'Test Product 2',
      price: 1999,
      quantity: 1
    }
  ] as CartItem[],
  totalAmount: 7997,
  createdAt: '2023-01-01T00:00:00Z',
  updatedAt: '2023-01-01T00:00:00Z',
  ttl: 1234567890
}

const mockUseCartStore = {
  cart: mockCart,
  getTotalItems: jest.fn(() => 3),
  getTotalAmount: jest.fn(() => 7997)
}

const mockUpdateCartItem = { mutateAsync: jest.fn() }
const mockRemoveFromCart = { mutateAsync: jest.fn() }

jest.mock('@/store/cart-store', () => ({
  useCartStore: () => mockUseCartStore
}))

jest.mock('@/hooks/use-cart', () => ({
  useUpdateCartItem: () => mockUpdateCartItem,
  useRemoveFromCart: () => mockRemoveFromCart
}))

describe('Cart', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders cart items correctly', () => {
    render(<Cart />)
    
    expect(screen.getByText('Shopping Cart (3 items)')).toBeInTheDocument()
    expect(screen.getByText('Test Product 1')).toBeInTheDocument()
    expect(screen.getByText('Test Product 2')).toBeInTheDocument()
    expect(screen.getByText('$29.99 each')).toBeInTheDocument()
    expect(screen.getByText('$19.99 each')).toBeInTheDocument()
    expect(screen.getByText('$79.97')).toBeInTheDocument()
  })

  it('shows empty cart message when cart is empty', () => {
    mockUseCartStore.cart = null
    
    render(<Cart />)
    
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.getByText('Add some products to get started!')).toBeInTheDocument()
  })

  it('updates item quantity when quantity buttons are clicked', async () => {
    mockUpdateCartItem.mutateAsync.mockResolvedValue({})
    
    render(<Cart />)
    
    const increaseButtons = screen.getAllByRole('button', { name: /\+/ })
    fireEvent.click(increaseButtons[0])
    
    await waitFor(() => {
      expect(mockUpdateCartItem.mutateAsync).toHaveBeenCalledWith({
        productId: '1',
        quantity: 3
      })
    })
  })

  it('removes item when remove button is clicked', async () => {
    mockRemoveFromCart.mutateAsync.mockResolvedValue({})
    
    render(<Cart />)
    
    const removeButtons = screen.getAllByText('Remove')
    fireEvent.click(removeButtons[0])
    
    await waitFor(() => {
      expect(mockRemoveFromCart.mutateAsync).toHaveBeenCalledWith({
        sessionId: 'test-session',
        productId: '1'
      })
    })
  })

  it('calls onCheckout when checkout button is clicked', () => {
    const mockOnCheckout = jest.fn()
    
    render(<Cart onCheckout={mockOnCheckout} />)
    
    const checkoutButton = screen.getByRole('button', { name: /proceed to checkout/i })
    fireEvent.click(checkoutButton)
    
    expect(mockOnCheckout).toHaveBeenCalled()
  })

  it('disables quantity controls when updating', () => {
    render(<Cart />)
    
    const decreaseButtons = screen.getAllByRole('button', { name: /\-/ })
    const increaseButtons = screen.getAllByRole('button', { name: /\+/ })
    
    // First item has quantity 2, so decrease button should be enabled
    expect(decreaseButtons[0]).not.toBeDisabled()
    expect(increaseButtons[0]).not.toBeDisabled()
    
    // Second item has quantity 1, so decrease button should be disabled
    expect(decreaseButtons[1]).toBeDisabled()
    expect(increaseButtons[1]).not.toBeDisabled()
  })

  it('hides header when showHeader is false', () => {
    render(<Cart showHeader={false} />)
    
    expect(screen.queryByText('Shopping Cart (3 items)')).not.toBeInTheDocument()
  })
})