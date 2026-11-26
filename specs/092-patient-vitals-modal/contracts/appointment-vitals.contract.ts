/**
 * Contract: Appointment Vitals Modal & Trigger Interfaces
 * Path: specs/092-patient-vitals-modal/contracts/appointment-vitals.contract.ts
 */

import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';
import type { AdminUiLocale } from '@/config/locale';

export interface AppointmentVitalsTriggerProps {
  readonly appointmentId: string;
  readonly hasVitals?: boolean;
  readonly onClick?: () => void;
  readonly className?: string;
  readonly locale?: AdminUiLocale;
}

export interface AppointmentVitalsModalTarget {
  readonly appointmentId: string;
  readonly patientId: string;
  readonly patientName: string;
  readonly appointmentDate: string;
  readonly doctorName?: string;
}

export interface AppointmentVitalsModalProps {
  readonly target: AppointmentVitalsModalTarget | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly locale?: AdminUiLocale;
  readonly onVitalsUpdated?: () => void;
  readonly onOpenInBody?: () => void;
}

export interface AppointmentVitalsPayload {
  readonly appointmentVitals: VitalSignsRecord | null;
  readonly patientHistory: VitalSignsRecord[];
}
