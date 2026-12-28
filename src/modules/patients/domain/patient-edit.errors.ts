export interface StaffEditActor {
  readonly email: string;
  readonly staffRole: string;
}

/**
 * Raised when a patient record was modified by another actor after the dialog opened.
 */
export class PatientEditConflictError extends Error {
  readonly code = 'CONFLICT' as const;
  constructor(patientId: string) {
    super(`[AdminEditPatient] Stale write conflict detected for patientId=${patientId}`);
    this.name = 'PatientEditConflictError';
  }
}

/**
 * Raised when the target Patient DocType record does not exist in ERPNext.
 */
export class PatientNotFoundError extends Error {
  readonly code = 'NOT_FOUND' as const;
  constructor(patientId: string) {
    super(`[AdminEditPatient] Patient not found: patientId=${patientId}`);
    this.name = 'PatientNotFoundError';
  }
}

/**
 * Raised when a non-manager staff member attempts to alter restricted patient account settings.
 */
export class PatientStatusForbiddenError extends Error {
  readonly code = 'STATUS_FORBIDDEN' as const;
  constructor(role: string) {
    super(`[AdminEditPatient] Role "${role}" is not authorized to change patient status`);
    this.name = 'PatientStatusForbiddenError';
  }
}
