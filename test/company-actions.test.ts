import { describe, it, expect } from 'vitest';
import {
  getCompaniesAction,
  saveCompanyAction,
  deleteCompanyAction,
} from '@/actions/companies';

describe('Company Server Actions (US5)', () => {
  it('retrieves default preset companies', async () => {
    const list = await getCompaniesAction();
    expect(list.length).toBeGreaterThan(50);
  });

  it('saves and retrieves a custom company with branches', async () => {
    const payload = {
      id: 'custom_red_sea_energy',
      nameAr: 'شركة البحر الأحمر للطاقة',
      nameEn: 'Red Sea Energy',
      displayName: 'شركة البحر الأحمر للطاقة',
      country: 'SA',
      sector: 'petroleum_energy',
      branches: [
        { id: 'br_jeddah', nameAr: 'فرع جدة', city: 'Jeddah' },
        { id: 'br_yanbu', nameAr: 'فرع ينبع', city: 'Yanbu' },
      ],
      isActive: true,
    };

    const res = await saveCompanyAction(payload);
    expect(res.success).toBe(true);
    expect(res.company).toBeDefined();
    expect(res.company?.branches?.length).toBe(2);

    const list = await getCompaniesAction({ country: 'SA' });
    const found = list.find((c) => c.id === 'custom_red_sea_energy');
    expect(found).toBeDefined();
    expect(found?.nameAr).toBe('شركة البحر الأحمر للطاقة');
  });

  it('deletes a custom company', async () => {
    const deleteRes = await deleteCompanyAction('custom_red_sea_energy');
    expect(deleteRes.success).toBe(true);
  });
});
