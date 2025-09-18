import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { CheckoutForm } from '../checkout-form'
import { useCartStore } from '@/store/cart-store'
import { useCreateOrder } from '@/hooks/use-orders'

// Mock dependencies
jest.mock('next/navigation')
jest.mock('@/store/cart-store')
jest.mock('@/hooks/use-orders')

const mockPush = jest.fn()
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>
const mockUseCartStore = useCartStore as jest.MockedFunction<typeof useCartStore>
const mockUseCreateOrder = useCreateOrder as jest.MockedFunction<typeof useCreateOrder>

// Test wrapper with QueryClient
const TestWrapper = ({ children }: { children: React.ReactNode }) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}

describe('CheckoutForm', () => {
  const mockCart = {
    sessionId: 'test-session',
    items: [
      {
        productId: '1',
        name: 'Test Product',
        price: 1000, // $10.00
        quantity: 2
      }
    ],
    totalAmount: 2000,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z',
    ttl: 123456789
  }

  const mockCreateOrder = {
    mutateAsync: jest.fn(),
    isLoading: false,
    error: null
  }

  beforeEach(() => {
    jest.clearAllMocks()
    
    mockUseRouter.mockReturnValue({
      push: mockPush,
      back: jest.fn(),
      forward: jest.fn(),
      refresh: jest.fn(),
      replace: jest.fn(),
      prefetch: jest.fn(),
    })

    mockUseCartStore.mockReturnValue({
      cart: mockCart,
      getTotalAmount: () => 2000,
      clearCart: jest.fn(),
      isLoading: false,
      error: null,
      setCart: jest.fn(),
      addItem: jest.fn(),
      removeItem: jest.fn(),
      updateItemQuantity: jest.fn(),
      setLoading: jest.fn(),
      setError: jest.fn(),
      getTotalItems: () => 2,
    })

    mockUseCreateOrder.mockReturnValue(mockCreateOrder)
  })

  it('renders checkout form with cart items', () => {
    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    expect(screen.getByText('Checkout')).toBeInTheDocument()
    expect(screen.getByText('Customer Information')).toBeInTheDocument()
    expect(screen.getByText('Shipping Address')).toBeInTheDocument()
    expect(screen.getByText('Order Summary')).toBeInTheDocument()
    expect(screen.getByText('Test Product × 2')).toBeInTheDocument()
    expect(screen.getByText('Place Order - $20.00')).toBeInTheDocument()
  })

  it('shows empty cart message when cart is empty', () => {
    mockUseCartStore.mockReturnValue({
      cart: null,
      getTotalAmount: () => 0,
      clearCart: jest.fn(),
      isLoading: false,
      error: null,
      setCart: jest.fn(),
      addItem: jest.fn(),
      removeItem: jest.fn(),
      updateItemQuantity: jest.fn(),
      setLoading: jest.fn(),
      setError: jest.fn(),
      getTotalItems: () => 0,
    })

    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.getByText('Continue Shopping')).toBeInTheDocument()
  })

  it('validates required fields', async () => {
    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    const submitButton = screen.getByText('Place Order - $20.00')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Name is required')).toBeInTheDocument()
    })
  })

  it('validates email format', async () => {
    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    const emailInput = screen.getByLabelText('Email Address *')
    fireEvent.change(emailInput, { target: { value: 'invalid-email' } })

    const submitButton = screen.getByText('Place Order - $20.00')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Invalid email format')).toBeInTheDocument()
    })
  })

  it('validates ZIP code format', async () => {
    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    const zipInput = screen.getByLabelText('ZIP Code *')
    fireEvent.change(zipInput, { target: { value: 'invalid' } })

    const submitButton = screen.getByText('Place Order - $20.00')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Invalid ZIP code format')).toBeInTheDocument()
    })
  })

  it('submits form with valid data', async () => {
    const mockOrder = {
      orderId: 'order-123',
      sessionId: 'test-session',
      status: 'PENDING' as const,
      items: mockCart.items,
      totalAmount: 2000,
      customerInfo: {
        name: 'John Doe',
        email: 'john@example.com',
        address: {
          street: '123 Main St',
          city: 'Anytown',
          state: 'CA',
          zipCode: '12345'
        }
      },
      createdAt: '2023-01-01T00:00:00Z',
      updatedAt: '2023-01-01T00:00:00Z'
    }

    mockCreateOrder.mutateAsync.mockResolvedValue(mockOrder)

    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    // Fill out form
    fireEvent.change(screen.getByLabelText('Full Name *'), {
      target: { value: 'John Doe' }
    })
    fireEvent.change(screen.getByLabelText('Email Address *'), {
      target: { value: 'john@example.com' }
    })
    fireEvent.change(screen.getByLabelText('Street Address *'), {
      target: { value: '123 Main St' }
    })
    fireEvent.change(screen.getByLabelText('City *'), {
      target: { value: 'Anytown' }
    })
    fireEvent.change(screen.getByLabelText('State *'), {
      target: { value: 'CA' }
    })
    fireEvent.change(screen.getByLabelText('ZIP Code *'), {
      target: { value: '12345' }
    })

    // Submit form
    const submitButton = screen.getByText('Place Order - $20.00')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(mockCreateOrder.mutateAsync).toHaveBeenCalledWith({
        sessionId: 'test-session',
        customerInfo: {
          name: 'John Doe',
          email: 'john@example.com',
          address: {
            street: '123 Main St',
            city: 'Anytown',
            state: 'CA',
            zipCode: '12345'
          }
        }
      })
    })

    expect(mockPush).toHaveBeenCalledWith('/order-confirmation/order-123')
  })

  it('handles form submission error', async () => {
    mockCreateOrder.mutateAsync.mockRejectedValue(new Error('Order failed'))

    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    // Fill out form with valid data
    fireEvent.change(screen.getByLabelText('Full Name *'), {
      target: { value: 'John Doe' }
    })
    fireEvent.change(screen.getByLabelText('Email Address *'), {
      target: { value: 'john@example.com' }
    })
    fireEvent.change(screen.getByLabelText('Street Address *'), {
      target: { value: '123 Main St' }
    })
    fireEvent.change(screen.getByLabelText('City *'), {
      target: { value: 'Anytown' }
    })
    fireEvent.change(screen.getByLabelText('State *'), {
      target: { value: 'CA' }
    })
    fireEvent.change(screen.getByLabelText('ZIP Code *'), {
      target: { value: '12345' }
    })

    // Submit form
    const submitButton = screen.getByText('Place Order - $20.00')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Order failed')).toBeInTheDocument()
    })
  })

  it('clears field errors when user starts typing', async () => {
    render(
      <TestWrapper>
        <CheckoutForm />
      </TestWrapper>
    )

    // Submit to trigger validation errors
    const submitButton = screen.getByText('Place Order - $20.00')
    fireEvent.click(submitButton)

    await waitFor(() => {
      expect(screen.getByText('Name is required')).toBeInTheDocument()
    })

    // Start typing in name field
    const nameInput = screen.getByLabelText('Full Name *')
    fireEvent.change(nameInput, { target: { value: 'J' } })

    // Error should be cleared
    expect(screen.queryByText('Name is required')).not.toBeInTheDocument()
  })
})