import { OrderStatusPage } from '@/components/ui/order-status'

interface OrderStatusPageProps {
  params: {
    orderId: string
  }
}

export default function OrderStatus({ params }: OrderStatusPageProps) {
  return <OrderStatusPage orderId={params.orderId} />
}

export const metadata = {
  title: 'Order Status - Serverless Ecommerce Demo',
  description: 'Track your order status',
}