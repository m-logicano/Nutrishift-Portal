/**
 * Referral Center Domain Types & Schemas
 * Location: src/modules/referrals/domain/referral.types.ts
 */

import { z } from 'zod';
import {
  ReferralScope,
  ReferralStatus,
  UrgencyLevel,
  FacilityType,
} from './referral-enums';

export const SlaTrackingSchema = z.object({
  orderedAt: z.string(),
  targetResponseDeadline: z.string(),
  targetAppointmentDeadline: z.string(),
  isEscalated: z.boolean().default(false),
});

export type SlaTracking = z.infer<typeof SlaTrackingSchema>;

export const PayerPreAuthSchema = z.object({
  insuranceProvider: z.string().min(1),
  policyNumber: z.string().min(1),
  preAuthNumber: z.string().min(1),
  validUntil: z.string().optional(),
});

export type PayerPreAuth = z.infer<typeof PayerPreAuthSchema>;

export const ReferralResponseSchema = z.object({
  respondedAt: z.string(),
  respondedBy: z.string(),
  responseNotes: z.string().optional(),
  scheduledAppointmentId: z.string().optional(),
  scheduledDateTime: z.string().optional(),
  findingsSummary: z.string().optional(),
  findingsDocumentUrl: z.string().optional(),
});

export type ReferralResponse = z.infer<typeof ReferralResponseSchema>;

export const ClinicalReferralSchema = z.object({
  id: z.string().uuid(),
  referralNumber: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string(),
  orderingPractitionerId: z.string(),
  orderingPractitionerName: z.string(),
  scope: z.enum([
    ReferralScope.THIS_TENANT,
    ReferralScope.INTERNAL_NETWORK,
    ReferralScope.CONTRACTED,
    ReferralScope.KNOWN_EXTERNAL,
    ReferralScope.EXTERNAL,
  ]),
  targetFacilityType: z.enum([
    FacilityType.HOSPITAL,
    FacilityType.CLINIC,
    FacilityType.LAB,
    FacilityType.IMAGING_CENTER,
    FacilityType.SPECIALIST_CENTER,
    FacilityType.EMERGENCY,
    FacilityType.PHYSIOTHERAPY,
    FacilityType.OTHER,
  ]),
  targetOperatorId: z.string().nullable().optional(),
  targetOperatorName: z.string().nullable().optional(),
  targetTenantId: z.string().nullable().optional(),
  targetTenantName: z.string().nullable().optional(),
  contractedFacilityId: z.string().nullable().optional(),
  externalFacilityName: z.string().nullable().optional(),
  externalFacilityAddress: z.string().nullable().optional(),
  externalContact: z.string().nullable().optional(),
  specialtiesRequired: z.array(z.string()).default([]),
  reasons: z.array(z.string()).default([]),
  referralGoal: z.string().min(1),
  clinicalNotes: z.string().optional(),
  urgency: z.enum([
    UrgencyLevel.ROUTINE,
    UrgencyLevel.URGENT,
    UrgencyLevel.EMERGENCY,
  ]),
  status: z.enum([
    ReferralStatus.PENDING,
    ReferralStatus.ACCEPTED,
    ReferralStatus.REJECTED,
    ReferralStatus.SCHEDULED,
    ReferralStatus.ATTENDED,
    ReferralStatus.CLOSED_LOOP,
    ReferralStatus.CANCELLED,
  ]),
  sla: SlaTrackingSchema,
  preAuth: PayerPreAuthSchema.optional(),
  response: ReferralResponseSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ClinicalReferral = z.infer<typeof ClinicalReferralSchema>;

export const DispatchReferralInputSchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().min(1),
  scope: z.enum([
    ReferralScope.THIS_TENANT,
    ReferralScope.INTERNAL_NETWORK,
    ReferralScope.CONTRACTED,
    ReferralScope.KNOWN_EXTERNAL,
    ReferralScope.EXTERNAL,
  ]),
  targetFacilityType: z.enum([
    FacilityType.HOSPITAL,
    FacilityType.CLINIC,
    FacilityType.LAB,
    FacilityType.IMAGING_CENTER,
    FacilityType.SPECIALIST_CENTER,
    FacilityType.EMERGENCY,
    FacilityType.PHYSIOTHERAPY,
    FacilityType.OTHER,
  ]),
  targetOperatorId: z.string().optional(),
  targetOperatorName: z.string().optional(),
  targetTenantId: z.string().optional(),
  targetTenantName: z.string().optional(),
  contractedFacilityId: z.string().optional(),
  externalFacilityName: z.string().optional(),
  externalFacilityAddress: z.string().optional(),
  externalContact: z.string().optional(),
  specialtiesRequired: z.array(z.string()).default([]),
  reasons: z.array(z.string()).min(1, 'At least one reason is required'),
  referralGoal: z.string().min(3, 'Referral goal must be at least 3 characters'),
  clinicalNotes: z.string().optional(),
  urgency: z.enum([
    UrgencyLevel.ROUTINE,
    UrgencyLevel.URGENT,
    UrgencyLevel.EMERGENCY,
  ]).default(UrgencyLevel.ROUTINE),
  preAuth: PayerPreAuthSchema.optional(),
});

export type DispatchReferralInput = z.infer<typeof DispatchReferralInputSchema>;

export const AcceptReferralInputSchema = z.object({
  referralId: z.string().uuid(),
  notes: z.string().optional(),
  scheduledDateTime: z.string().optional(),
  scheduledAppointmentId: z.string().optional(),
});

export type AcceptReferralInput = z.infer<typeof AcceptReferralInputSchema>;

export const RejectReferralInputSchema = z.object({
  referralId: z.string().uuid(),
  rejectionReason: z.string().min(5, 'Rejection reason must be at least 5 characters'),
});

export type RejectReferralInput = z.infer<typeof RejectReferralInputSchema>;

export const CloseReferralLoopInputSchema = z.object({
  referralId: z.string().uuid(),
  findingsSummary: z.string().min(5, 'Findings summary must be at least 5 characters'),
  findingsDocumentUrl: z.string().optional(),
});

export type CloseReferralLoopInput = z.infer<typeof CloseReferralLoopInputSchema>;

export const FacilityRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum([
    FacilityType.HOSPITAL,
    FacilityType.CLINIC,
    FacilityType.LAB,
    FacilityType.IMAGING_CENTER,
    FacilityType.SPECIALIST_CENTER,
    FacilityType.EMERGENCY,
    FacilityType.PHYSIOTHERAPY,
    FacilityType.OTHER,
  ]),
  scope: z.enum([ReferralScope.CONTRACTED, ReferralScope.KNOWN_EXTERNAL]),
  phone: z.string(),
  altPhone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string(),
  contactPerson: z.string().optional(),
  specialties: z.array(z.string()).default([]),
  contractStartDate: z.string().optional(),
  contractEndDate: z.string().optional(),
  isActive: z.boolean().default(true),
});

export type FacilityRecord = z.infer<typeof FacilityRecordSchema>;
