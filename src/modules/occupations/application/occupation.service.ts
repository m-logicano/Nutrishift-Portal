import { OCCUPATION_CONFIG } from '@/config/occupations';
import type { OccupationRepositoryPort } from '../domain/occupation.port';
import type { OccupationItem } from '../domain/occupation.types';
import { occupationRepository } from '../infrastructure/occupation.repo';

export interface OccupationServiceDeps {
  readonly repo?: OccupationRepositoryPort;
}

export class OccupationSearchValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OccupationSearchValidationError';
  }
}

/**
 * Pure read/search query service for the Occupations catalog (no 'use server').
 * Safe to invoke from HTTP GET Route Handlers and Server Components.
 */
export async function listOccupations(
  tenantId: string,
  search?: string,
  deps?: OccupationServiceDeps
): Promise<OccupationItem[]> {
  const cleanTenantId = tenantId.trim();
  if (!cleanTenantId) {
    throw new Error('[listOccupations] tenantId is required');
  }

  const trimmedSearch = search?.trim() ?? '';
  if (trimmedSearch.length > OCCUPATION_CONFIG.validation.maxSearchLength) {
    throw new OccupationSearchValidationError(
      `Search query exceeds maximum length of ${OCCUPATION_CONFIG.validation.maxSearchLength} characters.`
    );
  }

  const repo = deps?.repo ?? occupationRepository;
  const limit = trimmedSearch
    ? OCCUPATION_CONFIG.limits.searchResultLimit
    : OCCUPATION_CONFIG.limits.defaultListLimit;

  return repo.listActive(cleanTenantId, trimmedSearch || undefined, limit);
}
