import { z } from 'zod';
import type { LocalPatientLinksSummary } from '../infrastructure/patient-local-links.repo';

export const DeletePatientInputSchema = z.object({
  patientId: z.string().trim().min(1),
  expectedModified: z.string().trim().optional(),
});
export type DeletePatientInput = z.infer<typeof DeletePatientInputSchema>;

export const DeactivatePatientAccountInputSchema = z.object({
  patientId: z.string().trim().min(1),
  expectedModified: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
  disablePortalLogin: z.boolean().default(true),
  disableCustomerIfLastActive: z.boolean().default(true),
});
export type DeactivatePatientAccountInput = z.input<typeof DeactivatePatientAccountInputSchema>;
export type DeactivatePatientAccountParsed = z.output<typeof DeactivatePatientAccountInputSchema>;

export const ReactivatePatientAccountInputSchema = z.object({
  patientId: z.string().trim().min(1),
  expectedModified: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
  reactivatePortalLogin: z.boolean().default(true),
  reactivateCustomer: z.boolean().default(true),
});
export type ReactivatePatientAccountInput = z.input<typeof ReactivatePatientAccountInputSchema>;
export type ReactivatePatientAccountParsed = z.output<typeof ReactivatePatientAccountInputSchema>;

export type TargetStepStatus = 'succeeded' | 'skipped' | 'failed';

export interface TargetStepResult {
  readonly status: TargetStepStatus;
  readonly reason?: string;
}

export interface LifecycleTargetResults {
  readonly sessionRevocation: TargetStepResult;
  readonly portalUser: TargetStepResult;
  readonly patient: TargetStepResult;
  readonly customer: TargetStepResult;
}

export interface PatientLifecyclePreflight {
  readonly patientId: string;
  readonly patientName: string;
  readonly status: 'Active' | 'Disabled' | string;
  readonly modified: string | null;
  readonly customerId: string | null;
  readonly customerDisabled: boolean;
  readonly portalEmail: string | null;
  readonly portalUserExists: boolean;
  readonly portalUserEnabled: boolean;
  readonly isStaffPortalConflict: boolean;
  readonly isPortalEmailSharedWithActiveSibling: boolean;
  readonly activeSiblingCount: number;
  readonly totalSiblingCount: number;
  readonly activeSubscription: {
    readonly tier: string;
    readonly expiresAt: string | null;
  } | null;
  readonly upcomingOpenAppointmentsCount: number;
  readonly localLinks: LocalPatientLinksSummary;
}

export type PatientLifecycleErrorCode =
  | 'UNAUTHORIZED'
  | 'IMPERSONATING'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'HAS_LINKED_RECORDS'
  | 'UNEXPECTED';

export type DeletePatientActionResult =
  | {
      readonly success: true;
      readonly patientId: string;
    }
  | {
      readonly success: false;
      readonly code: PatientLifecycleErrorCode;
      readonly error: string;
      readonly localLinks?: LocalPatientLinksSummary;
      readonly erpnextDetail?: string;
    };

export type AccountLifecycleActionResult =
  | {
      readonly success: true;
      readonly partialFailure: boolean;
      readonly patientId: string;
      readonly targetResults: LifecycleTargetResults;
    }
  | {
      readonly success: false;
      readonly code: PatientLifecycleErrorCode;
      readonly error: string;
      readonly targetResults?: LifecycleTargetResults;
    };
