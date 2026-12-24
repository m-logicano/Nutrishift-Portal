import { z } from 'zod';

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

export type PaymentMode =
  | 'Cash'
  | 'Credit Card'
  | 'Card'
  | 'Vodafone Cash'
  | 'InstaPay'
  | 'Bank Transfer'
  | 'Insurance'
  | 'Package';

export type FinancialPaymentStatus =
  | 'Paid'
  | 'Partially Paid'
  | 'Unpaid'
  | 'Under Review'
  | 'Insurance'
  | 'Free'
  | 'Refunded';

export interface AppointmentFinancialSnapshot {
  billingItemCode?: string;
  billingItemName?: string;
  serviceFeeGross: number;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  discountAmount: number;
  netAmount: number;
  paidAmount: number;
  remainingBalance: number;
  currency: 'EGP' | 'USD';
  paymentStatus: FinancialPaymentStatus;
  paymentMode?: PaymentMode;
  salesInvoiceId?: string;
  paymentEntryId?: string;
  referenceNo?: string;
  insuranceCompany?: string;
  insurancePlan?: string;
  insurancePolicyNo?: string;
  copayAmount?: number;
  collectedAt?: string;
  collectedBy?: string;
}

export const CollectAppointmentPaymentSchema = z.object({
  appointmentId: z.string().min(1, 'معرّف الموعد مطلوب'),
  patientId: z.string().min(1, 'معرّف المريض مطلوب'),
  amount: z.number().positive('مبلغ التحصيل يجب أن يكون أكبر من صفر'),
  paymentMode: z.enum([
    'Cash',
    'Credit Card',
    'Card',
    'Vodafone Cash',
    'InstaPay',
    'Bank Transfer',
    'Insurance',
    'Package',
  ]),
  referenceNumber: z.string().max(100).optional(),
  notes: z.string().max(250).optional(),
  insuranceCompany: z.string().optional(),
  insurancePlan: z.string().optional(),
  insurancePolicyNo: z.string().optional(),
  copayAmount: z.number().optional(),
});

export type CollectAppointmentPaymentInput = z.infer<typeof CollectAppointmentPaymentSchema>;
export type CollectPaymentInput = CollectAppointmentPaymentInput;

export interface PatientQuickCardData {
  patientId: string;
  patientName: string;
  phone?: string;
  email?: string;
  sex?: 'Male' | 'Female' | 'Other';
  dob?: string;
  age?: number;
  country?: string;
  governorate?: string;
  city?: string;
  subscriptionTier: string;
  insuranceCompany?: string;
  insurancePolicyNo?: string;
  insurancePlan?: string;
  currentAppointment?: {
    id: string;
    date: string;
    time: string;
    status: 'Scheduled' | 'Checked In' | 'Closed' | 'Cancelled' | 'No-Show' | 'Open' | string;
    queueSequence?: number;
    checkInTimestamp?: string;
    bookingCreationDateTime?: string;
    examinationStartTime?: string;
    examinationEndTime?: string;
    practitionerId?: string;
    practitionerName: string;
    serviceName: string;
    durationMinutes: number;
    notes?: string;
    financial: AppointmentFinancialSnapshot;
  };
  lifetimeStats: {
    totalAppointmentsCount: number;
    totalSpendEGP: number;
    outstandingBalanceEGP: number;
    hasOutstandingDebt: boolean;
    recentInvoices: Array<{
      name: string;
      postingDate: string;
      grandTotal: number;
      outstandingAmount: number;
      status: string;
    }>;
  };
}

export interface PaymentPresetOption {
  id: 'full' | 'p75' | 'p50' | 'p25' | 'zero';
  fraction: number;
  calculateAmount: (netAmount: number) => number;
}

export const PAYMENT_PRESET_OPTIONS: readonly PaymentPresetOption[] = [
  {
    id: 'full',
    fraction: 1.0,
    calculateAmount: (net) => Math.max(0, net),
  },
  {
    id: 'p75',
    fraction: 0.75,
    calculateAmount: (net) => Math.max(0, Math.round(net * 0.75)),
  },
  {
    id: 'p50',
    fraction: 0.5,
    calculateAmount: (net) => Math.max(0, Math.round(net * 0.5)),
  },
  {
    id: 'p25',
    fraction: 0.25,
    calculateAmount: (net) => Math.max(0, Math.round(net * 0.25)),
  },
  {
    id: 'zero',
    fraction: 0,
    calculateAmount: () => 0,
  },
] as const;

