import { getRequiredDefaultTenantId } from '@/config/communications';
import { formatPatientSalutation, type SalutationGender, type SalutationLocale } from '../domain/salutation';
import type { OccupationItem } from '../domain/occupation.types';
import { listOccupations, type OccupationServiceDeps } from './occupation.service';

export interface ResolvePatientSalutationInput {
  readonly tenantId?: string;
  readonly patientName?: string | null;
  readonly occupation?: string | null;
  readonly gender?: SalutationGender;
  readonly locale?: SalutationLocale;
}

export interface BilingualPatientSalutations {
  readonly ar: string;
  readonly en: string;
}

/**
 * Loads the tenant's active occupations catalog safely and returns canonical salutations.
 * If the catalog query fails transiently, logs a warning and falls back to respectful Mr./Ms./أستاذ/أستاذة.
 */
async function loadCatalogSafely(
  tenantId: string,
  deps?: OccupationServiceDeps
): Promise<readonly OccupationItem[]> {
  try {
    return await listOccupations(tenantId, undefined, deps);
  } catch (err) {
    console.warn('[salutation.service] Failed to load occupations catalog, using default respectful prefix:', err);
    return [];
  }
}

/**
 * Resolves a single localized respectful salutation for a patient using MariaDB occupation prefixes.
 */
export async function resolvePatientSalutationForPatient(
  input: ResolvePatientSalutationInput,
  deps?: OccupationServiceDeps
): Promise<string> {
  const tenantId = input.tenantId?.trim() || getRequiredDefaultTenantId();
  const catalog = input.occupation?.trim() ? await loadCatalogSafely(tenantId, deps) : [];
  return formatPatientSalutation({
    patientName: input.patientName,
    occupation: input.occupation,
    gender: input.gender,
    locale: input.locale ?? 'ar',
    catalog,
  }).displayName;
}

/**
 * Resolves both Arabic and English respectful salutations for a patient with a single catalog lookup.
 */
export async function resolveBilingualPatientSalutations(
  input: Omit<ResolvePatientSalutationInput, 'locale'>,
  deps?: OccupationServiceDeps
): Promise<BilingualPatientSalutations> {
  const tenantId = input.tenantId?.trim() || getRequiredDefaultTenantId();
  const catalog = input.occupation?.trim() ? await loadCatalogSafely(tenantId, deps) : [];

  return {
    ar: formatPatientSalutation({
      patientName: input.patientName,
      occupation: input.occupation,
      gender: input.gender,
      locale: 'ar',
      catalog,
    }).displayName,
    en: formatPatientSalutation({
      patientName: input.patientName,
      occupation: input.occupation,
      gender: input.gender,
      locale: 'en',
      catalog,
    }).displayName,
  };
}
