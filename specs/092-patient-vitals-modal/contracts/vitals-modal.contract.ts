/**
 * Contract: Reusable Patient Vital Signs Dialog Interface
 * Path: specs/092-patient-vitals-modal/contracts/vitals-modal.contract.ts
 */

import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';
import type { AdminUiLocale } from '@/config/locale';

export interface PatientVitalSignsDialogTargetPatient {
  readonly id: string;
  readonly name: string;
  readonly phone?: string;
}

export interface PatientVitalSignsDialogProps {
  /** Controls modal visibility */
  readonly isOpen: boolean;

  /** Dismiss handler */
  readonly onClose: () => void;

  /**
   * If provided, locks the dialog to this specific patient (e.g. from Patient Profile).
   * If omitted, renders the canonical PatientSearchCombobox.
   */
  readonly patient?: PatientVitalSignsDialogTargetPatient | null;

  /** Optional Appointment ID to link the created vital signs record to */
  readonly appointmentId?: string | null;

  /** Callback invoked when vitals are saved successfully */
  readonly onSaved?: (record: VitalSignsRecord) => void;

  /** Language direction and copy selector */
  readonly locale?: AdminUiLocale;
}
