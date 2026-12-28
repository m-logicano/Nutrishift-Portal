import { z } from 'zod';
import type { LocalPatientLinksSummary } from '../infrastructure/patient-local-links.repo';

export const ACCOUNT_MERGE_MODES = ['absorb_lead', 'merge_patients'] as const;
export type AccountMergeMode = (typeof ACCOUNT_MERGE_MODES)[number];

export const MERGE_FIELD_CHOICES = ['target', 'source'] as const;
export type MergeFieldChoice = (typeof MERGE_FIELD_CHOICES)[number];

export const AbsorbLeadInputSchema = z.object({
  mode: z.literal('absorb_lead'),
  targetPatientId: z.string().trim().min(1),
  sourceCustomerId: z.string().trim().min(1),
  keepEmailChoice: z.enum(MERGE_FIELD_CHOICES).default('source'),
  expectedTargetModified: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
});

export const MergePatientsInputSchema = z.object({
  mode: z.literal('merge_patients'),
  targetPatientId: z.string().trim().min(1),
  sourcePatientId: z.string().trim().min(1),
  keepEmailChoice: z.enum(MERGE_FIELD_CHOICES).default('target'),
  keepPhoneChoice: z.enum(MERGE_FIELD_CHOICES).default('target'),
  expectedTargetModified: z.string().trim().optional(),
  expectedSourceModified: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
});

export const ExecuteAccountMergeInputSchema = z.discriminatedUnion('mode', [
  AbsorbLeadInputSchema,
  MergePatientsInputSchema,
]);

export type ExecuteAccountMergeInput = z.input<typeof ExecuteAccountMergeInputSchema>;
export type ExecuteAccountMergeParsed = z.output<typeof ExecuteAccountMergeInputSchema>;

export interface MergeEntitySnapshot {
  readonly kind: 'patient' | 'customer_lead';
  readonly id: string;
  readonly displayName: string;
  readonly email: string | null;
  readonly isSyntheticEmail: boolean;
  readonly mobile: string | null;
  readonly status: string;
  readonly customerId: string | null;
  readonly modified: string | null;
  readonly familyRole: string | null;
  readonly hasPortalUser: boolean;
  readonly isStaffConflict: boolean;
  readonly erpnextCounts: {
    readonly appointments: number;
    readonly vitals: number;
    readonly invoices: number;
    readonly subscriptions: number;
    readonly files: number;
  };
  readonly localLinks: LocalPatientLinksSummary;
}

export interface AccountMergePreflight {
  readonly mode: AccountMergeMode;
  readonly target: MergeEntitySnapshot;
  readonly source: MergeEntitySnapshot;
  readonly blockers: readonly string[];
  readonly warnings: readonly string[];
  readonly defaultEmailChoice: MergeFieldChoice;
  readonly defaultPhoneChoice: MergeFieldChoice;
}

export type SourceDisposition =
  | 'hard_merged'
  | 'deleted'
  | 'disabled_archived'
  | 'skipped';

export interface LocalMergeTransferSummary {
  readonly rowsUpdatedByTable: Readonly<Record<string, number>>;
  readonly rowsDedupedByTable: Readonly<Record<string, number>>;
  readonly totalUpdated: number;
  readonly totalDeduped: number;
}

export interface AccountMergeExecutionResult {
  readonly mode: AccountMergeMode;
  readonly targetPatientId: string;
  readonly targetCustomerId: string;
  readonly sourceId: string;
  readonly winningEmail: string | null;
  readonly winningPhone: string | null;
  readonly patientDisposition: SourceDisposition;
  readonly customerDisposition: SourceDisposition;
  readonly frappeUserAction: 'migrated' | 'kept_winning' | 'disabled_source' | 'none' | 'warning';
  readonly localTransfer: LocalMergeTransferSummary;
  readonly notes: readonly string[];
}
