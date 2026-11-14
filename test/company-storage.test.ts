import { describe, it, expect, beforeEach } from 'vitest';
import {
  getCustomCompanies,
  saveCustomCompany,
  removeCustomCompany,
  clearCustomCompanies,
} from '@/lib/companies/custom-companies-storage';

describe('Custom Companies Storage Gateway (US3)', () => {
  beforeEach(() => {
    clearCustomCompanies();
  });

  it('saves and retrieves a custom company', () => {
    const created = saveCustomCompany('شركة الرياض للتقنية', 'SA', 'telecom_tech');
    expect(created.nameAr).toBe('شركة الرياض للتقنية');
    expect(created.country).toBe('SA');
    expect(created.isCustom).toBe(true);

    const list = getCustomCompanies();
    expect(list.length).toBe(1);
    expect(list[0].nameAr).toBe('شركة الرياض للتقنية');
  });

  it('deduplicates when saving an existing company', () => {
    saveCustomCompany('شركة النيل للأدوية', 'EG');
    saveCustomCompany('شركة النيل للأدوية', 'EG');

    const list = getCustomCompanies();
    expect(list.length).toBe(1);
  });

  it('removes a custom company', () => {
    const created = saveCustomCompany('شركة البحر الأحمر', 'SA');
    expect(getCustomCompanies().length).toBe(1);

    const removed = removeCustomCompany(created.id);
    expect(removed).toBe(true);
    expect(getCustomCompanies().length).toBe(0);
  });
});
