export interface CheckoutRequest {
  patientId: string;
  customerId: string;
  planId: string;
  planTier?: string;
  email: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutResult {
  checkoutUrl: string;
  sessionId: string;
}

export interface PaymentWebhookEvent {
  eventId: string;
  type: string;
  patientId: string;
  customerId: string;
  planId: string;
  planTier?: string;
  amount: number;
  currency: string;
  gatewayTransactionId: string;
}
