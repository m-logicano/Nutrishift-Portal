/**
 * Contract: ERPNext Patient Custom Fields (Feature 060)
 *
 * Non-destructive vendor extension definitions adhering to Constitution Principle IV.
 * Used by both `scripts/erpnext-finance/07-setup-patient-custom-fields.js` and
 * `scripts/erpnext-finance/07-setup-patient-custom-fields.test` verification.
 */

export interface PatientCustomFieldSpec {
  readonly dt: 'Patient';
  readonly fieldname:
    | 'custom_subscription_tier'
    | 'custom_family_role'
    | 'custom_primary_patient'
    | 'custom_trial_redeemed_at';
  readonly label: string;
  readonly fieldtype: 'Select' | 'Link' | 'Datetime';
  readonly insert_after: string;
  readonly options?: string;
  readonly default?: string;
  readonly description: string;
}

export const PATIENT_CUSTOM_FIELD_SPECS: readonly PatientCustomFieldSpec[] = [
  {
    dt: 'Patient',
    fieldname: 'custom_subscription_tier',
    label: 'Subscription Tier',
    fieldtype: 'Select',
    insert_after: 'status',
    options: 'free\nstarter\nvip\nintensive\nelite\npaid\npremium\npro\nadmin',
    default: 'free',
    description: 'Authoritative portal subscription tier for access gating and admin filtering.',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_family_role',
    label: 'Family Role',
    fieldtype: 'Select',
    insert_after: 'customer',
    options: 'Primary Account Holder\nSpouse\nChild\nParent\nOther',
    default: 'Primary Account Holder',
    description: 'Role of this patient within a shared Customer family billing account.',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_primary_patient',
    label: 'Primary Patient',
    fieldtype: 'Link',
    insert_after: 'custom_family_role',
    options: 'Patient',
    description: 'Primary account holder Patient when this record is a dependent family member.',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_trial_redeemed_at',
    label: 'Trial Redeemed At',
    fieldtype: 'Datetime',
    insert_after: 'custom_subscription_tier',
    description: 'Clinic local datetime (YYYY-MM-DD HH:mm:ss) when free trial was consumed.',
  },
] as const;

export interface CustomFieldVerificationReport {
  readonly allPresent: boolean;
  readonly existingFields: readonly string[];
  readonly missingFields: readonly string[];
  readonly listQueryStatuses: readonly {
    readonly endpoint: string;
    readonly httpStatus: number;
    readonly ok: boolean;
    readonly error?: string;
  }[];
}
