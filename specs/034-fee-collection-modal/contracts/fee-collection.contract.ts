/**
 * UI & Server Action Contract for Fee Collection Modal
 */

import type { AppointmentFinancialSnapshot, PaymentMode } from '@/modules/billing/types';

export interface FeeCollectionPayload {
  appointmentId: string;
  patientId: string;
  amount: number;
  paymentMode: PaymentMode;
  referenceNumber?: string;
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  copayAmount?: number;
}

export interface FeeCollectionResult {
  success: boolean;
  receipt?: AppointmentFinancialSnapshot;
  error?: string;
}

export interface FinancialPaymentControlComponentProps {
  mode: 'creation' | 'collection';
  serviceFeeGross: number;
  initialSnapshot?: Partial<AppointmentFinancialSnapshot>;
  appointmentId?: string;
  patientId?: string;
  patientName?: string;
  onChange?: (snapshot: AppointmentFinancialSnapshot) => void;
  onPaymentSuccess?: (receipt: AppointmentFinancialSnapshot) => void;
  onCancel?: () => void;
  compact?: boolean;
}
