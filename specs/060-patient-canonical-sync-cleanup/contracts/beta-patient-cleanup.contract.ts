/**
 * Contract: Beta ERPNext Patient Cleanup & Canonical Recreation (Feature 060)
 *
 * Defines cohort classification, strict FK deletion order, protected records,
 * and dry-run/execute output contracts for `scripts/erpnext/cleanup-legacy-beta-patients.js`.
 */

export type PatientCleanupCohort =
  | 'PROTECTED_CANONICAL'
  | 'ORPHAN_DUPLICATE'
  | 'TEST_FIXTURE_PURGE'
  | 'ACTIVE_LEGACY_RECREATE';

export interface RecreatePatientSeed {
  readonly email: string;
  readonly fullName: string;
  readonly mobile?: string;
  readonly sex: 'Male' | 'Female' | 'Other';
  readonly country: string;
  readonly subscriptionTier: 'free' | 'starter' | 'vip' | 'intensive' | 'elite';
}

export interface CleanupPlanItem {
  readonly patientName: string | null;
  readonly customerName: string | null;
  readonly email: string | null;
  readonly cohort: PatientCleanupCohort;
  readonly linkedAppointments: readonly string[];
  readonly linkedInvoices: readonly string[];
  readonly linkedPayments: readonly string[];
  readonly linkedVitalSigns: readonly string[];
  readonly linkedAddresses: readonly string[];
  readonly linkedContacts: readonly string[];
  readonly linkedFiles: readonly string[];
  readonly recreateSeed: RecreatePatientSeed | null;
}

export interface CleanupExecutionResult {
  readonly mode: 'dry-run' | 'execute';
  readonly deletedCounts: {
    readonly paymentEntriesCancelled: number;
    readonly paymentEntriesDeleted: number;
    readonly salesInvoicesCancelled: number;
    readonly salesInvoicesDeleted: number;
    readonly appointmentsDeleted: number;
    readonly vitalSignsDeleted: number;
    readonly filesDeleted: number;
    readonly addressesDeleted: number;
    readonly patientsDeleted: number;
    readonly contactsDeleted: number;
    readonly customersDeleted: number;
  };
  readonly recreatedAccounts: readonly {
    readonly email: string;
    readonly customerId: string;
    readonly patientId: string; // Expected ^PAT-\d{4}-\d+$
  }[];
  readonly accountsSettingsRestored: boolean;
  readonly preservedCanonicalPatients: readonly string[];
  readonly preservedUsers: readonly string[];
}
