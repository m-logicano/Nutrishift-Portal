import { ClinicDefaultsSchema } from '@/modules/admin/clinic-settings';
import { describe, it, expect } from 'vitest';

describe('ClinicDefaults.catalogConfig', () => {
  it('parses with default allowedItemGroups containing استشارات عامة', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.catalogConfig.allowedItemGroups).toContain('استشارات عامة');
  });

  it('parses with default excludedItemGroups containing Demo Item Group', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.catalogConfig.excludedItemGroups).toContain('Demo Item Group');
  });

  it('parses with default excludedItemCodePrefixes containing sku', () => {
    const d = ClinicDefaultsSchema.parse({});
    expect(d.catalogConfig.excludedItemCodePrefixes).toContain('sku');
  });
});
