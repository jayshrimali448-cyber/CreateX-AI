import { apiRequest } from './api';
import type { EntitlementView, PaymentRecord } from '@/src/types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

export interface RazorpayCheckoutResult {
  status: 'verified' | 'cancelled' | 'failed';
  message: string;
  entitlement?: EntitlementView;
  payment?: PaymentRecord;
}

export async function startRazorpayCheckout(params: {
  planId: 'monthly_99' | 'quarterly_249';
  userEmail: string;
  userName: string;
}): Promise<RazorpayCheckoutResult> {
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK could not load. Please refresh or check your internet connection.');
  }

  const order = await apiRequest<{
    orderId: string;
    amount: number;
    currency: string;
    keyId: string;
    plan: { name: string; priceInr: number; durationDays: number };
  }>('/api/payments/razorpay/create-order', {
    method: 'POST',
    body: JSON.stringify({ planId: params.planId }),
  });

  return new Promise<RazorpayCheckoutResult>((resolve) => {
    const rzp = new window.Razorpay!({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: 'CreateX AI',
      description: `${order.plan.name} (${order.plan.durationDays} days)`,
      order_id: order.orderId,
      prefill: {
        name: params.userName,
        email: params.userEmail,
      },
      theme: {
        color: '#2563EB',
      },
      modal: {
        ondismiss: () => {
          void apiRequest('/api/payments/razorpay/failed', {
            method: 'POST',
            body: JSON.stringify({ orderId: order.orderId, reason: 'Checkout closed by user.' }),
          }).catch(() => {});
          resolve({ status: 'cancelled', message: 'Payment window closed.' });
        },
      },
      handler: async (response: {
        razorpay_order_id?: string;
        razorpay_payment_id?: string;
        razorpay_signature?: string;
      }) => {
        try {
          const verified = await apiRequest<{
            verified: boolean;
            payment: PaymentRecord;
            entitlement: EntitlementView;
          }>('/api/payments/razorpay/verify', {
            method: 'POST',
            body: JSON.stringify(response),
          });
          resolve({
            status: 'verified',
            message: 'Payment verified and subscription activated.',
            entitlement: verified.entitlement,
            payment: verified.payment,
          });
        } catch (err) {
          resolve({
            status: 'failed',
            message: err instanceof Error ? err.message : 'Payment signature verification failed.',
          });
        }
      },
    });

    rzp.on('payment.failed', (resp) => {
      const desc = resp.error?.description || 'Payment failed at gateway.';
      void apiRequest('/api/payments/razorpay/failed', {
        method: 'POST',
        body: JSON.stringify({ orderId: order.orderId, reason: desc }),
      }).catch(() => {});
      resolve({ status: 'failed', message: desc });
    });

    rzp.open();
  });
}
