import type { OccupationSeedItem } from '@/config/occupations.seed';
import type {
  CreateOccupationRepoInput,
  OccupationItem,
  UpdateOccupationPrefixesRepoInput,
} from './occupation.types';

/**
 * Repository Port for tenant-scoped Occupation catalog persistence (DIP).
 */
export interface OccupationRepositoryPort {
  listActive(tenantId: string, search?: string, limit?: number): Promise<OccupationItem[]>;
  findByNormalizedKey(tenantId: string, normalizedKey: string): Promise<OccupationItem | null>;
  countCustom(tenantId: string): Promise<number>;
  create(input: CreateOccupationRepoInput): Promise<OccupationItem>;
  updatePrefixes(input: UpdateOccupationPrefixesRepoInput): Promise<OccupationItem | null>;
  seedDefaults(
    tenantId: string,
    seeds: readonly OccupationSeedItem[]
  ): Promise<{ inserted: number; skipped: number }>;
}
