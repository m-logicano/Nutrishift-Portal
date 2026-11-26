import { z } from 'zod';
import { PlanTierSchema, type PlanTier } from './subscription.types';
import type { PaidPlanTier, SubscriptionDurationMonths } from '@/config/subscriptions';

/**
 * Normalized Customer Subscription entity backed by ERPNext's native `Subscription` DocType
 * (`party_type = 'Customer'`, `party = customerId`).
 *
 * Subscriptions belong to `Customer` (commercial/billing identity), NOT flat custom fields
 * on `Patient` (clinical EHR record).
 */
export const CustomerSubscriptionRecordSchema = z.object({
  id: z.string().min(1),
  customerId: z.string().min(1),
  tier: PlanTierSchema,
  planName: z.string().nullable(),
  erpnextStatus: z.string(),
  startDate: z.string().nullable(),
  expiresAt: z.string().nullable(),
  cancelAtPeriodEnd: z.boolean(),
});

export type CustomerSubscriptionRecord = z.infer<typeof CustomerSubscriptionRecordSchema>;

export interface ActivateCustomerSubscriptionInput {
  customerId: string;
  planTier: PaidPlanTier;
  durationMonths: SubscriptionDurationMonths;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  company?: string;
  costCenter?: string;
}

/**
 * Port interface for Customer-owned Subscription lifecycle persistence.
 */
export interface CustomerSubscriptionPort {
  getActiveSubscriptionForCustomer(
    customerId: string
  ): Promise<CustomerSubscriptionRecord | null>;

  getActiveSubscriptionsByCustomers(
    customerIds: string[]
  ): Promise<Map<string, CustomerSubscriptionRecord>>;

  activateCustomerSubscription(
    input: ActivateCustomerSubscriptionInput
  ): Promise<CustomerSubscriptionRecord>;

  syncPatientTierProjection(
    patientId: string,
    tier: PlanTier
  ): Promise<void>;
}
