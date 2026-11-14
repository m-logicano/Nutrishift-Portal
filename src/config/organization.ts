/**
 * Organization Configuration & Identity Policy Defaults
 * Feature: 049-patient-assessment-system
 */

export interface OrganizationIdentityPolicy {
  /**
   * Action when an incoming submission's phone matches 1 existing patient,
   * but the submitted first name does not match the patient name.
   */
  single_phone_name_mismatch: 'auto_family' | 'flag_conflict';

  /**
   * Action when an incoming submission's phone matches >1 existing patients (family account),
   * but the submitted first name matches none of them.
   */
  multi_phone_no_name_match: 'auto_create_under_family' | 'flag_conflict';

  /**
   * Action when an incoming code (PAT-XXXXX) resolves, but the phone in the form
   * differs from the recorded patient phone.
   */
  code_phone_mismatch: 'accept_code_log_warning' | 'flag_conflict';

  /**
   * Comparison mode for Arabic first-name matching.
   */
  name_comparison_mode: 'exact_normalized' | 'fuzzy_levenshtein';

  /**
   * Levenshtein distance threshold (0 to 3) if fuzzy matching is active.
   */
  fuzzy_threshold: number;
}

import { ERPNEXT_CONFIG } from './erpnext';
import { getRequiredDefaultTenantId } from './communications';

export interface PlatformTenantSeedConfig {
  id: string;
  slug: string;
  name: string;
  companyName: string;
}

export const PLATFORM_TENANT_DISPLAY_DEFAULTS = {
  networkSuffix: 'Clinic Network',
} as const;

export function getPlatformTenantSeedConfig(): PlatformTenantSeedConfig {
  const id = getRequiredDefaultTenantId();
  const slug = process.env.DEFAULT_TENANT_SLUG?.trim() || id;
  const companyName = process.env.ERPNEXT_DEFAULT_COMPANY?.trim() || ERPNEXT_CONFIG.defaultCompany;
  const name =
    process.env.DEFAULT_TENANT_NAME?.trim() ||
    `${companyName} ${PLATFORM_TENANT_DISPLAY_DEFAULTS.networkSuffix}`;

  return { id, slug, name, companyName };
}

export const DEFAULT_IDENTITY_POLICY: OrganizationIdentityPolicy = {
  single_phone_name_mismatch: 'flag_conflict', // Conservative default per Decision 1
  multi_phone_no_name_match: 'flag_conflict',
  code_phone_mismatch: 'accept_code_log_warning',
  name_comparison_mode: 'exact_normalized',
  fuzzy_threshold: 2,
};
