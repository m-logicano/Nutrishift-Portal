import { ConfigurationError } from '@/lib/errors';
import { ERPNextApiError } from '@/lib/erpnext/client';

const DURATION_EXTENSION_FIELDS = [
  'custom_duration_minutes',
  'custom_catalog_item_id',
  'custom_price_snapshot',
] as const;

export const DURATION_SETUP_REMEDIATION_CMD =
  'node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute';

function extractErrorText(error: ERPNextApiError): string {
  const body =
    typeof error.responseBody === 'string'
      ? error.responseBody
      : JSON.stringify(error.responseBody ?? '');
  return `${error.message} ${body}`;
}

function mentionsMissingDurationExtension(errorText: string): boolean {
  const isFieldPermissionOrUnknown =
    errorText.includes('Field not permitted') ||
    errorText.includes('Unknown column') ||
    errorText.includes('Unknown field');
  if (!isFieldPermissionOrUnknown) {
    return false;
  }
  return DURATION_EXTENSION_FIELDS.some((field) => errorText.includes(field));
}

/**
 * Translates ERPNext HTTP 417 missing custom-field errors on Patient Appointment
 * into an actionable ConfigurationError instead of letting silent schema drift pass.
 */
export function assertAppointmentSchemaError(error: unknown): void {
  if (!(error instanceof ERPNextApiError) || error.status !== 417) {
    return;
  }
  const errorText = extractErrorText(error);
  if (!mentionsMissingDurationExtension(errorText)) {
    return;
  }
  throw new ConfigurationError(
    'Patient Appointment Duration Custom Fields',
    `ERPNext rejected custom duration fields on Patient Appointment. Run provisioning: ${DURATION_SETUP_REMEDIATION_CMD}`
  );
}
