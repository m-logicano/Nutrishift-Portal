'use server';

import {
  getPatientProfileSectionsBundle,
  type PatientProfileSectionsBundle,
  type PatientSectionsBundleInput,
  type SectionFetchResult,
  type PatientAppointmentsSectionData,
  type PatientAssessmentsSectionData,
} from '@/lib/patients/patient-profile-sections.service';

export type {
  PatientProfileSectionsBundle,
  PatientSectionsBundleInput,
  SectionFetchResult,
  PatientAppointmentsSectionData,
  PatientAssessmentsSectionData,
};

/**
 * Server Action wrapper around getPatientProfileSectionsBundle.
 * Kept for backward-compatibility with existing action callers and test suites.
 */
export async function getPatientProfileSectionsBundleAction(input: {
  readonly patientId: string;
  readonly customerId?: string | null;
}): Promise<PatientProfileSectionsBundle> {
  return getPatientProfileSectionsBundle(input);
}
