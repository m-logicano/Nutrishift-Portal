import { z } from 'zod';

/**
 * Commission calculation scheme
 */
export const CommissionSchemeEnum = z.enum(['percentage', 'fixed_fee']);
export type CommissionScheme = z.infer<typeof CommissionSchemeEnum>;

/**
 * Override rule for specific catalog items (e.g. InBody vs Consultation)
 */
export const ItemCommissionOverrideSchema = z.object({
  itemCode: z.string().min(1),
  itemName: z.string().optional(),
  scheme: CommissionSchemeEnum,
  rate: z.number().nonnegative(),
});
export type ItemCommissionOverride = z.infer<typeof ItemCommissionOverrideSchema>;

/**
 * Practitioner Commission Contract Rule
 */
export const CommissionRuleSchema = z.object({
  practitionerId: z.string().min(1),
  practitionerName: z.string().min(1),
  defaultScheme: CommissionSchemeEnum.default('percentage'),
  defaultRate: z.number().nonnegative().default(50),
  itemOverrides: z.record(z.string(), ItemCommissionOverrideSchema).default({}),
  isActive: z.boolean().default(true),
  notes: z.string().optional().nullable(),
  updatedAt: z.string().datetime().optional(),
});
export type CommissionRule = z.infer<typeof CommissionRuleSchema>;

/**
 * Accrual Status lifecycle
 */
export const AccrualStatusEnum = z.enum(['pending', 'settled', 'reversed']);
export type AccrualStatus = z.infer<typeof AccrualStatusEnum>;

/**
 * Single clinical transaction split record
 */
export const AccrualLineItemSchema = z.object({
  id: z.string(),
  postingDate: z.string(),
  invoiceId: z.string(),
  patientName: z.string(),
  patientCode: z.string().optional().nullable(),
  practitionerId: z.string(),
  practitionerName: z.string(),
  itemCode: z.string(),
  itemName: z.string(),
  collectedAmount: z.number(),
  paymentMode: z.string(),
  appliedScheme: CommissionSchemeEnum,
  appliedRate: z.number(),
  doctorShare: z.number(),
  clinicMargin: z.number(),
  isReturn: z.boolean().default(false),
  status: AccrualStatusEnum.default('pending'),
  settlementVoucherId: z.string().optional().nullable(),
  settledAt: z.string().optional().nullable(),
});
export type AccrualLineItem = z.infer<typeof AccrualLineItemSchema>;

/**
 * Aggregated summary per practitioner for a given time window
 */
export interface PractitionerAccrualSummary {
  practitionerId: string;
  practitionerName: string;
  specialty?: string;
  totalEncounters: number;
  grossCollected: number;
  totalDoctorShare: number;
  totalClinicMargin: number;
  pendingDoctorShare: number;
  settledDoctorShare: number;
  effectiveCommissionRate: number;
  payoutSupplierName: string;
}

/**
 * Top-level KPI overview metrics for the executive strip
 */
export interface AccrualsOverviewMetrics {
  period: {
    startDate: string;
    endDate: string;
  };
  totalGrossRevenue: number;
  totalDoctorAccruals: number;
  totalClinicMargin: number;
  averageCommissionSplitPercent: number;
  activePractitionersCount: number;
  pendingDisbursementsCount: number;
  currency: string;
}

/**
 * Input schema for executing a consolidated practitioner settlement disbursement
 */
export const SettleAccrualsInputSchema = z.object({
  practitionerId: z.string().min(1, 'Practitioner ID is required'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid start date (YYYY-MM-DD) required'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid end date (YYYY-MM-DD) required'),
  settlementAmount: z.number().positive('Settlement amount must be positive'),
  paidFromAccount: z.string().min(1, 'Payment source account is required'),
  modeOfPayment: z.enum(['Bank Transfer', 'Cash', 'InstaPay']),
  referenceNo: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  idempotencyKey: z.string().min(8, 'Idempotency key required'),
});
export type SettleAccrualsInput = z.infer<typeof SettleAccrualsInputSchema>;

/**
 * Result returned after successful ERPNext disbursement
 */
export interface SettlementResult {
  success: boolean;
  erpnextVoucherId: string;
  settledAmount: number;
  settledVisitsCount: number;
  postingDate: string;
  practitionerName: string;
}
