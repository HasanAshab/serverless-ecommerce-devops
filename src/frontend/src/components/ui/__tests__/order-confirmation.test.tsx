import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { OrderConfirmation } from '../order-confirmation'
import { useOrder } from '@/hooks/use-orders'
import { OrderStatus } from '@/types/order'

// Mock dependencies
jest.mock('next/navigation')
jest.mock('@/hooks/use-orders')

const mockPush = jest.fn()
const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>
const mockUseOrder = useOrder as jest.MockedFunction<typeof useOrder>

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

describe('OrderConfirmation', () => {
  const mockOrder = {
    orderId: 'order-123',
    sessionId: 'session-123',
    status: OrderStatus.PENDING,
    items: [
      {
        productId: '1',
        name: 'Test Product',
        price: 1000,
        quantity: 2
      }
    ],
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
  })

  it('renders loading state', () => {
    mockUseOrder.mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Loading order details...')).toBeInTheDocument()
  })

  it('renders error state when order not found', () => {
    mockUseOrder.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Order not found'),
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Order Not Found')).toBeInTheDocument()
    expect(screen.getByText('Continue Shopping')).toBeInTheDocument()
    expect(screen.getByText('Go Home')).toBeInTheDocument()
  })

  it('renders order confirmation with order details', () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Order Confirmed!')).toBeInTheDocument()
    expect(screen.getByText('Order #order-123')).toBeInTheDocument()
    expect(screen.getByText('Test Product')).toBeInTheDocument()
    expect(screen.getByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('john@example.com')).toBeInTheDocument()
    expect(screen.getByText('123 Main St')).toBeInTheDocument()
  })

  it('displays correct order status', () => {
    const processingOrder = { ...mockOrder, status: OrderStatus.PROCESSING }
    
    mockUseOrder.mockReturnValue({
      data: processingOrder,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('PROCESSING')).toBeInTheDocument()
  })

  it('calculates and displays correct totals', () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="order-123" />
      </TestWrapper>
    )

    // Subtotal: $20.00
    expect(screen.getByText('$20.00')).toBeInTheDocument()
    // Tax (8%): $1.60
    expect(screen.getByText('$1.60')).toBeInTheDocument()
    // Total: $21.60
    expect(screen.getByText('$21.60')).toBeInTheDocument()
  })

  it('shows track order and continue shopping buttons', () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Track Order')).toBeInTheDocument()
    expect(screen.getByText('Continue Shopping')).toBeInTheDocument()
  })

  it('redirects to home when no order ID provided', () => {
    mockUseOrder.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    })

    render(
      <TestWrapper>
        <OrderConfirmation orderId="" />
      </TestWrapper>
    )

    expect(mockPush).toHaveBeenCalledWith('/')
  })
})