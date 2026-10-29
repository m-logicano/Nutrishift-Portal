export interface RecordPaymentRequest {
  patientId: string;
  customerId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  gatewayTransactionId: string;
  idempotencyKey: string;
}

export interface RecordPaymentResult {
  paymentEntryId: string;
  alreadyRecorded: boolean;
}
