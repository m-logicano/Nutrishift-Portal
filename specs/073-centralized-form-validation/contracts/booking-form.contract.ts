/**
 * Contract: Centralized Validation & Form Formatter
 */

export interface ZodErrorFormattingContract {
  /**
   * Converts any ZodError (or generic Error) into a single user-friendly localized string.
   */
  formatZodError(error: unknown): string;

  /**
   * Extracts map of field keys to localized error strings for inline form binding.
   */
  extractZodFieldErrors(error: unknown): Record<string, string>;
}

export interface BookingFormStateContract {
  patientName: string;
  phone: string;
  email?: string;
  sex: 'Female' | 'Male';
  practitionerId: string;
  catalogItemId: string;
  appointmentDate: string;
  slotStartTime: string;
  notes?: string;
}
