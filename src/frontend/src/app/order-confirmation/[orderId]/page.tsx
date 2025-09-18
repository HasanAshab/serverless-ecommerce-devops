import { OrderConfirmation } from '@/components/ui/order-confirmation'

interface OrderConfirmationPageProps {
  params: {
    orderId: string
  }
}

export default function OrderConfirmationPage({ params }: OrderConfirmationPageProps) {
  return <OrderConfirmation orderId={params.orderId} />
}

export const metadata = {
  title: 'Order Confirmation - Serverless Ecommerce Demo',
  description: 'Your order has been confirmed',
}