import type { AdminUiLocale } from '@/config/locale';
import { patientProfileCopyAr } from './patient-profile.ar';
import { patientProfileCopyEn, type PatientProfileCopy } from './patient-profile.en';

/**
 * Pure bilingual selector for Admin Patient Profile copy (safe in both Server and Client modules).
 */
export function getPatientProfileCopy(locale: AdminUiLocale): PatientProfileCopy {
  return locale === 'en' ? patientProfileCopyEn : patientProfileCopyAr;
}
