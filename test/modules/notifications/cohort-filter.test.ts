import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cohortFilterService } from '@/modules/notifications/application/cohort-filter.service';
import * as patientDir from '@/modules/admin/patient-directory';
import type { PatientDoc } from '@/lib/erpnext/types';

describe('CohortFilterService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('estimates audience for all patients', async () => {
    vi.spyOn(patientDir, 'listPatients').mockResolvedValue({
      patients: [
        { name: 'PAT-001', patient_name: 'أحمد محمود', mobile: '01012345678', email: 'ahmed@example.com', sex: 'Male', custom_subscription_tier: 'paid' } as unknown as PatientDoc,
        { name: 'PAT-002', patient_name: 'سارة إبراهيم', mobile: '01123456789', email: 'sara@example.com', sex: 'Female', custom_subscription_tier: 'paid' } as unknown as PatientDoc,
      ],
      total: 2,
      page: 0,
      pageSize: 10,
    });

    const result = await cohortFilterService.estimateAudience({
      audienceType: 'all_patients',
    });

    expect(result.estimatedCount).toBe(2);
    expect(result.sampleRecipients.length).toBe(2);
    expect(result.sampleRecipients[0].name).toBe('أحمد محمود');
  });

  it('filters audience by active subscribers (paid tier)', async () => {
    vi.spyOn(patientDir, 'listPatients').mockResolvedValue({
      patients: [
        { name: 'PAT-001', patient_name: 'أحمد محمود', mobile: '01012345678', email: 'ahmed@example.com', sex: 'Male', custom_subscription_tier: 'paid' } as unknown as PatientDoc,
      ],
      total: 1,
      page: 0,
      pageSize: 10,
    });

    const result = await cohortFilterService.estimateAudience({
      audienceType: 'active_subscribers',
      subscriptionTier: 'paid',
    });

    expect(result.estimatedCount).toBe(1);
    expect(result.sampleRecipients[0].tier).toBe('paid');
  });

  it('filters audience by gender when specified', async () => {
    vi.spyOn(patientDir, 'listPatients').mockResolvedValue({
      patients: [
        { name: 'PAT-001', patient_name: 'أحمد محمود', sex: 'Male', email: 'ahmed@example.com' } as unknown as PatientDoc,
        { name: 'PAT-002', patient_name: 'سارة إبراهيم', sex: 'Female', email: 'sara@example.com' } as unknown as PatientDoc,
      ],
      total: 2,
      page: 0,
      pageSize: 10,
    });

    const result = await cohortFilterService.estimateAudience({
      audienceType: 'all_patients',
      gender: 'Female',
    });

    expect(result.estimatedCount).toBe(1);
    expect(result.sampleRecipients[0].gender).toBe('Female');
  });

  it('resolves direct patient IDs when custom selection provided', async () => {
    const targetIds = ['PAT-999', 'PAT-888'];
    const resolved = await cohortFilterService.resolveTargetUserIds({
      audienceType: 'custom_selection',
      specificPatientIds: targetIds,
    });

    expect(resolved).toEqual(targetIds);
  });
});
