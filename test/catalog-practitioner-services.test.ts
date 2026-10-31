import { ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';
import { describe, it, expect } from 'vitest';

describe('ClinicDefaults.practitionerServices', () => {
  it('defaults to an empty object (show-all fallback for all practitioners)', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.practitionerServices).toEqual({});
  });

  it('accepts a map of practitioner → item_codes', () => {
    const d = ClinicDefaultsSchema.parse({
      practitionerServices: {
        'Mahmoud Mostafa': ['new_visit', 'vip_visit'],
        'Dr. Nada Ahmed': ['new_visit', '1st_revisit'],
      },
    });
    expect(d.practitionerServices['Mahmoud Mostafa']).toContain('vip_visit');
    expect(d.practitionerServices['Dr. Nada Ahmed']).not.toContain('vip_visit');
  });

  it('empty array for a practitioner means show all items (not zero items)', () => {
    const d = ClinicDefaultsSchema.parse({ practitionerServices: { 'Mahmoud Mostafa': [] } });
    expect(d.practitionerServices['Mahmoud Mostafa']).toHaveLength(0);
  });
});
