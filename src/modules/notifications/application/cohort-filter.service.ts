import { listPatients, type PatientDirectoryFilters } from '@/modules/admin/patient-directory';
import type {
  CohortFilterCriteria,
  AudienceEstimationResult,
  RecipientPreviewDTO,
} from '../domain/broadcast.types';

export class CohortFilterService {
  /**
   * Previews matching recipients and calculates estimated audience size.
   */
  async estimateAudience(
    criteria: CohortFilterCriteria
  ): Promise<AudienceEstimationResult> {
    const { recipients, total } = await this.resolveRecipients(criteria, 10);

    const sampleRecipients: RecipientPreviewDTO[] = recipients.map((p) => ({
      id: p.name,
      name: p.patient_name || p.name,
      identifier: p.mobile || p.email || p.name,
      tier: p.custom_subscription_tier || 'free',
      gender: p.sex || undefined,
    }));

    return {
      estimatedCount: total,
      sampleRecipients,
    };
  }

  /**
   * Resolves all target user IDs (`recipient_user_id`) for actual broadcast dispatch.
   */
  async resolveTargetUserIds(criteria: CohortFilterCriteria): Promise<string[]> {
    const targets = await this.resolveTargetRecipients(criteria);
    return targets.map((t) => t.userId);
  }

  /**
   * Resolves target recipients with both `userId` and `patientName` for personalized broadcast interpolation.
   */
  async resolveTargetRecipients(
    criteria: CohortFilterCriteria
  ): Promise<Array<{ readonly userId: string; readonly patientName: string }>> {
    if (criteria.audienceType === 'staff') {
      return [
        { userId: 'admin', patientName: 'Admin' },
        { userId: 'doctor_main', patientName: 'Doctor' },
        { userId: 'reception_main', patientName: 'Reception' },
      ];
    }

    if (criteria.audienceType === 'custom_selection') {
      return (criteria.specificPatientIds || []).map((id) => ({
        userId: id,
        patientName: id,
      }));
    }

    const { recipients } = await this.resolveRecipients(criteria, 500);
    return recipients.map((p) => ({
      userId: p.email || p.name,
      patientName: p.patient_name || p.name,
    }));
  }

  /**
   * Internal resolver connecting to ERPNext Patient Directory.
   */
  private async resolveRecipients(
    criteria: CohortFilterCriteria,
    limit: number
  ) {
    const filters: PatientDirectoryFilters = {
      pageSize: limit,
      page: 0,
    };

    if (criteria.searchQuery?.trim()) {
      filters.search = criteria.searchQuery.trim();
    }

    if (criteria.audienceType === 'active_subscribers') {
      filters.tier = 'paid';
    } else if (criteria.audienceType === 'free_tier') {
      filters.tier = 'free';
    } else if (criteria.subscriptionTier) {
      filters.tier = criteria.subscriptionTier;
    }

    const result = await listPatients(filters);

    let filtered = result.patients;
    if (criteria.gender) {
      filtered = filtered.filter((p) => p.sex === criteria.gender);
    }

    return {
      recipients: filtered,
      total: criteria.gender ? filtered.length : result.total,
    };
  }
}

export const cohortFilterService = new CohortFilterService();
