import { beforeEach, describe, expect, it, vi } from 'vitest';
import { erpnext } from '@/lib/erpnext/client';
import { PATIENT_EDIT_CONFIG } from '@/config/patient-profile';
import { listActivePractitioners } from '../practitioner.repo';

describe('practitioner.repo listActivePractitioners', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches active Healthcare Practitioners with 1h tagged cache and normalizes names', async () => {
    const getSpy = vi.spyOn(erpnext, 'get').mockResolvedValueOnce([
      { name: 'HLC-PRAC-001', practitioner_name: 'Dr. Amr Khaled' },
      { name: 'HLC-PRAC-002', practitioner_name: null },
    ]);

    const result = await listActivePractitioners();

    expect(result).toEqual([
      { id: 'HLC-PRAC-001', name: 'Dr. Amr Khaled' },
      { id: 'HLC-PRAC-002', name: 'HLC-PRAC-002' },
    ]);
    expect(getSpy).toHaveBeenCalledWith(
      expect.stringContaining('/api/resource/Healthcare Practitioner?'),
      expect.anything(),
      {
        revalidate: 3600,
        tags: [PATIENT_EDIT_CONFIG.cacheTags.practitionersList],
      }
    );
  });
});
