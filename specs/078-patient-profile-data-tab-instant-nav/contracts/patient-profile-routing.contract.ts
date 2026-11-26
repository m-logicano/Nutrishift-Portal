/**
 * Interface Contracts: Patient Profile Data Tab Separation & Instant Navigation (Spec 078)
 */

export type PatientProfileTabKey =
  | 'overview'
  | 'appointments'
  | 'documents'
  | 'assessments'
  | 'vitals'
  | 'inbody'
  | 'invoices'
  | 'audit';

export interface PatientProfileRouteRegistry {
  readonly patientBase: (patientId: string) => string;
  readonly patientAppointments: (patientId: string) => string;
  readonly patientDocuments: (patientId: string) => string;
  readonly patientAssessments: (patientId: string) => string;
  readonly patientVitals: (patientId: string) => string;
  readonly patientInBody: (patientId: string) => string;
  readonly patientInvoices: (patientId: string) => string;
  readonly patientAudit: (patientId: string) => string;
}

export interface PatientProfileTabsCopyContract {
  readonly overview: string;
  readonly appointments: string;
  readonly documents: string;
  readonly assessments: string;
  readonly vitals: string;
  readonly inbody: string;
  readonly invoices: string;
  readonly audit: string;
}

export interface PatientFullDossierLayoutContract {
  readonly layout?: 'grid' | 'stack';
}
