import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';

export interface TruncatedPatientName {
  /** Normalized full patient name without truncation */
  readonly fullName: string;
  /** Display name truncated to `maxLength` characters with ellipsis when exceeded */
  readonly displayName: string;
  /** True when `fullName` exceeded `maxLength` and was truncated */
  readonly isTruncated: boolean;
}

/**
 * Formats a patient's full name for bounded UI slots (such as combobox options
 * and selected inputs), appending the configured ellipsis when the character
 * count exceeds `maxLength`.
 */
export function truncatePatientDisplayName(
  rawName: string,
  maxLength: number = PATIENT_SEARCH_CONFIG.maxDisplayNameLength
): TruncatedPatientName {
  if (!Number.isInteger(maxLength) || maxLength < 1) {
    throw new RangeError(
      `[truncatePatientDisplayName] maxLength must be a positive integer. Received: ${maxLength}`
    );
  }

  const fullName = rawName.trim().replace(/\s+/g, ' ');
  const characters = Array.from(fullName);

  if (characters.length <= maxLength) {
    return { fullName, displayName: fullName, isTruncated: false };
  }

  const sliced = characters.slice(0, maxLength).join('').trimEnd();
  return {
    fullName,
    displayName: `${sliced}${PATIENT_SEARCH_CONFIG.truncationEllipsis}`,
    isTruncated: true,
  };
}
