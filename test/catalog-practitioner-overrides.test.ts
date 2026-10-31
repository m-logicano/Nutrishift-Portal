import { getLocalPractitionerOverride } from '@/modules/catalog/service';
import { ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';
import { describe, it, expect } from 'vitest';

describe('getLocalPractitionerOverride', () => {
  it('returns undefined when practitionerPricing is empty', () => {
    const defaults = ClinicDefaultsSchema.parse({});
    expect(getLocalPractitionerOverride('Mahmoud Mostafa', 'vip_visit', defaults)).toBeUndefined();
  });

  it('returns override when practitioner + item_code match', () => {
    const defaults = ClinicDefaultsSchema.parse({
      practitionerPricing: {
        'Mahmoud Mostafa': {
          vip_visit: { rateEgp: 800, durationMinutes: 60 },
        },
      },
    });
    const r = getLocalPractitionerOverride('Mahmoud Mostafa', 'vip_visit', defaults);
    expect(r?.custom_rate_egp).toBe(800);
    expect(r?.custom_duration_minutes).toBe(60);
  });

  it('returns undefined for a different practitioner on the same item', () => {
    const defaults = ClinicDefaultsSchema.parse({
      practitionerPricing: {
        'Mahmoud Mostafa': { vip_visit: { rateEgp: 800 } },
      },
    });
    expect(getLocalPractitionerOverride('Dr. Nada Ahmed', 'vip_visit', defaults)).toBeUndefined();
  });
});
