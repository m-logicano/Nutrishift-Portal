import { ConfigurationError } from '@/lib/errors';
import { ERPNextApiError } from '@/lib/erpnext/client';

const DURATION_EXTENSION_FIELDS = [
  'custom_duration_minutes',
  'custom_catalog_item_id',
  'custom_price_snapshot',
] as const;

const PRIMARY_GOAL_FIELD = 'custom_primary_goal';

export const DURATION_SETUP_REMEDIATION_CMD =
  'node scripts/erpnext-finance/06-setup-appointment-duration-support.js --execute';

export const PRIMARY_GOAL_SETUP_REMEDIATION_CMD =
  'npx tsx src/server/db/setup-marley-clinical-fields.ts';

function extractErrorText(error: ERPNextApiError): string {
  const body =
    typeof error.responseBody === 'string'
      ? error.responseBody
      : JSON.stringify(error.responseBody ?? '');
  return `${error.message} ${body}`;
}

function isMissingFieldErrorText(errorText: string): boolean {
  return (
    errorText.includes('Field not permitted') ||
    errorText.includes('Unknown column') ||
    errorText.includes('Unknown field')
  );
}

function mentionsMissingDurationExtension(errorText: string): boolean {
  if (!isMissingFieldErrorText(errorText)) {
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
  if (isMissingFieldErrorText(errorText) && errorText.includes(PRIMARY_GOAL_FIELD)) {
    throw new ConfigurationError(
      'Patient Appointment Primary Goal Custom Field',
      `ERPNext rejected custom_primary_goal on Patient Appointment. Run provisioning: ${PRIMARY_GOAL_SETUP_REMEDIATION_CMD}`
    );
  }
  if (!mentionsMissingDurationExtension(errorText)) {
    return;
  }
  throw new ConfigurationError(
    'Patient Appointment Duration Custom Fields',
    `ERPNext rejected custom duration fields on Patient Appointment. Run provisioning: ${DURATION_SETUP_REMEDIATION_CMD}`
  );
}
