import type { AIRoutingProfileDTO, UpsertAIRoutingProfileInput } from '../ai-profile.types';

export interface IAIRoutingProfileRepository {
  resolveProfileForTenant(
    tenantId: string,
    profileKey: string
  ): Promise<AIRoutingProfileDTO | null>;
  listProfilesForTenant(tenantId: string | null): Promise<readonly AIRoutingProfileDTO[]>;
  findById(id: string): Promise<AIRoutingProfileDTO | null>;
  upsertProfileWithRoutes(input: UpsertAIRoutingProfileInput): Promise<AIRoutingProfileDTO>;
  deleteProfile(id: string): Promise<void>;
}
