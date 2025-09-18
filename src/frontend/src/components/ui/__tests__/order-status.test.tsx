import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { OrderStatusPage } from '../order-status'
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

describe('OrderStatusPage', () => {
  const mockOrder = {
    orderId: 'order-123',
    sessionId: 'session-123',
    status: OrderStatus.PROCESSING,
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

  const mockRefetch = jest.fn()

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
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Loading order status...')).toBeInTheDocument()
  })

  it('renders error state when order not found', () => {
    mockUseOrder.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('Order not found'),
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Order Not Found')).toBeInTheDocument()
  })

  it('renders order status with progress steps', () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Order Status')).toBeInTheDocument()
    expect(screen.getByText('Order #order-123')).toBeInTheDocument()
    expect(screen.getByText('Order Progress')).toBeInTheDocument()
    expect(screen.getByText('Order Placed')).toBeInTheDocument()
    expect(screen.getByText('Processing')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
  })

  it('shows correct status for pending order', () => {
    const pendingOrder = { ...mockOrder, status: OrderStatus.PENDING }
    
    mockUseOrder.mockReturnValue({
      data: pendingOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('PENDING')).toBeInTheDocument()
  })

  it('shows correct status for completed order', () => {
    const completedOrder = { ...mockOrder, status: OrderStatus.COMPLETED }
    
    mockUseOrder.mockReturnValue({
      data: completedOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('COMPLETED')).toBeInTheDocument()
  })

  it('shows failed state for failed order', () => {
    const failedOrder = { ...mockOrder, status: OrderStatus.FAILED }
    
    mockUseOrder.mockReturnValue({
      data: failedOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Order Failed')).toBeInTheDocument()
    expect(screen.getByText('Contact Support')).toBeInTheDocument()
    expect(screen.getByText('Place New Order')).toBeInTheDocument()
  })

  it('allows manual refresh', async () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    const refreshButton = screen.getByText('Refresh')
    fireEvent.click(refreshButton)

    await waitFor(() => {
      expect(mockRefetch).toHaveBeenCalled()
    })
  })

  it('displays order items correctly', () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Order Items')).toBeInTheDocument()
    expect(screen.getByText('Test Product')).toBeInTheDocument()
    expect(screen.getByText('Quantity: 2 × $10.00')).toBeInTheDocument()
  })

  it('displays shipping information', () => {
    mockUseOrder.mockReturnValue({
      data: mockOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText('Shipping Information')).toBeInTheDocument()
    expect(screen.getByText('John Doe')).toBeInTheDocument()
    expect(screen.getByText('123 Main St')).toBeInTheDocument()
    expect(screen.getByText('Anytown, CA 12345')).toBeInTheDocument()
    expect(screen.getByText('Email: john@example.com')).toBeInTheDocument()
  })

  it('shows auto-refresh notice for active orders', () => {
    const processingOrder = { ...mockOrder, status: OrderStatus.PROCESSING }
    
    mockUseOrder.mockReturnValue({
      data: processingOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.getByText(/This page automatically refreshes every 30 seconds/)).toBeInTheDocument()
  })

  it('does not show auto-refresh notice for completed orders', () => {
    const completedOrder = { ...mockOrder, status: OrderStatus.COMPLETED }
    
    mockUseOrder.mockReturnValue({
      data: completedOrder,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="order-123" />
      </TestWrapper>
    )

    expect(screen.queryByText(/This page automatically refreshes every 30 seconds/)).not.toBeInTheDocument()
  })

  it('redirects to home when no order ID provided', () => {
    mockUseOrder.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: null,
      refetch: mockRefetch,
    })

    render(
      <TestWrapper>
        <OrderStatusPage orderId="" />
      </TestWrapper>
    )

    expect(mockPush).toHaveBeenCalledWith('/')
  })
})