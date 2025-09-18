import { render, screen, fireEvent } from '@testing-library/react'
import { CartSidebar, CartIcon } from '../cart-sidebar'

// Mock the cart store
const mockUseCartStore = {
  getTotalItems: jest.fn(() => 3)
}

jest.mock('@/store/cart-store', () => ({
  useCartStore: () => mockUseCartStore
}))

// Mock Next.js router
const mockPush = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush
  })
}))

// Mock the Cart component
jest.mock('../cart', () => ({
  Cart: ({ onCheckout }: { onCheckout: () => void }) => (
    <div>
      <div>Mock Cart Component</div>
      <button onClick={onCheckout}>Proceed to Checkout</button>
    </div>
  )
}))

describe('CartSidebar', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders when isOpen is true', () => {
    render(<CartSidebar isOpen={true} onClose={jest.fn()} />)
    
    expect(screen.getByText('Shopping Cart')).toBeInTheDocument()
    expect(screen.getByText('Mock Cart Component')).toBeInTheDocument()
  })

  it('does not render when isOpen is false', () => {
    render(<CartSidebar isOpen={false} onClose={jest.fn()} />)
    
    expect(screen.queryByText('Shopping Cart')).not.toBeInTheDocument()
  })

  it('calls onClose when close button is clicked', () => {
    const mockOnClose = jest.fn()
    render(<CartSidebar isOpen={true} onClose={mockOnClose} />)
    
    const closeButton = screen.getByRole('button', { name: /close/i })
    fireEvent.click(closeButton)
    
    expect(mockOnClose).toHaveBeenCalled()
  })

  it('calls onClose when backdrop is clicked', () => {
    const mockOnClose = jest.fn()
    render(<CartSidebar isOpen={true} onClose={mockOnClose} />)
    
    const backdrop = document.querySelector('.fixed.inset-0.bg-black')
    fireEvent.click(backdrop!)
    
    expect(mockOnClose).toHaveBeenCalled()
  })

  it('navigates to checkout and closes sidebar when checkout is clicked', () => {
    const mockOnClose = jest.fn()
    render(<CartSidebar isOpen={true} onClose={mockOnClose} />)
    
    const checkoutButton = screen.getByRole('button', { name: /proceed to checkout/i })
    fireEvent.click(checkoutButton)
    
    expect(mockOnClose).toHaveBeenCalled()
    expect(mockPush).toHaveBeenCalledWith('/checkout')
  })
})

describe('CartIcon', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders cart icon with item count', () => {
    render(<CartIcon onClick={jest.fn()} />)
    
    expect(screen.getByRole('button')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
  })

  it('shows 99+ when item count exceeds 99', () => {
    mockUseCartStore.getTotalItems.mockReturnValue(150)
    
    render(<CartIcon onClick={jest.fn()} />)
    
    expect(screen.getByText('99+')).toBeInTheDocument()
  })

  it('does not show count badge when cart is empty', () => {
    mockUseCartStore.getTotalItems.mockReturnValue(0)
    
    render(<CartIcon onClick={jest.fn()} />)
    
    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('calls onClick when clicked', () => {
    const mockOnClick = jest.fn()
    render(<CartIcon onClick={mockOnClick} />)
    
    const button = screen.getByRole('button')
    fireEvent.click(button)
    
    expect(mockOnClick).toHaveBeenCalled()
  })
})