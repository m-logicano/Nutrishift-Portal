import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext } from '@/lib/erpnext/client';
import { getPortalCarePackages } from '../services';
import { CARE_PACKAGE_ITEM_CODES } from '@/config/care-pricing';

const mockItemsResponse = [
  {
    name: CARE_PACKAGE_ITEM_CODES.BASIC,
    item_code: CARE_PACKAGE_ITEM_CODES.BASIC,
    item_name: 'باقة الأساس',
    marketing_title_ar: 'باقة الأساس',
    marketing_title_en: 'Basic Package',
    marketing_subtitle_ar: 'لحياة صحية وتنسيق القوام',
    marketing_subtitle_en: 'For a healthy lifestyle and body shaping',
    page_content: JSON.stringify({
      key: 'basic',
      badge_ar: 'خطة شهرية مرنة',
      badge_en: 'Flexible Monthly Plan',
      popular: false,
      original_monthly_rate_usd: 33,
      pricing_matrix: {
        '1': { EGP: 598, SAR: 198, AED: 132, USD: 33 },
        '3': { EGP: 899, SAR: 299, AED: 199, USD: 49 },
        '6': { EGP: 1599, SAR: 599, AED: 349, USD: 89, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 2699, SAR: 999, AED: 599, USD: 159, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: ['خطة مرنة', 'دعم فني'],
      clinical_features_en: ['Flexible plan', 'Technical support'],
    }),
  },
  {
    name: CARE_PACKAGE_ITEM_CODES.COMPREHENSIVE,
    item_code: CARE_PACKAGE_ITEM_CODES.COMPREHENSIVE,
    item_name: 'باقة الرعاية الشاملة 🌟',
    marketing_title_ar: 'باقة الرعاية الشاملة 🌟',
    marketing_title_en: 'Comprehensive Care Plan 🌟',
    marketing_subtitle_ar: 'للتغذية السليمة والحالات الخاصة والأمراض المزمنة',
    marketing_subtitle_en: 'Highly recommended medically for chronic conditions',
    page_content: JSON.stringify({
      key: 'comprehensive',
      badge_ar: 'الأكثر طلباً 🌟',
      badge_en: 'Most Popular 🌟',
      popular: true,
      original_monthly_rate_usd: 66,
      pricing_matrix: {
        '1': { EGP: 1132, SAR: 332, AED: 266, USD: 66 },
        '3': { EGP: 1699, SAR: 499, AED: 399, USD: 99 },
        '6': { EGP: 2999, SAR: 799, AED: 699, USD: 179, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 4899, SAR: 1499, AED: 1199, USD: 299, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: ['استشارة فيديو', 'متابعة سريرية'],
      clinical_features_en: ['Video consultation', 'Clinical follow-up'],
    }),
  },
  {
    name: CARE_PACKAGE_ITEM_CODES.INTENSIVE,
    item_code: CARE_PACKAGE_ITEM_CODES.INTENSIVE,
    item_name: 'باقة المتابعة المكثفة',
    marketing_title_ar: 'باقة المتابعة المكثفة',
    marketing_title_en: 'Intensive Care Plan',
    marketing_subtitle_ar: 'لتغيير العادات والتحفيز المستمر للوصول للهدف',
    marketing_subtitle_en: 'For maximum commitment, habit change and motivation',
    page_content: JSON.stringify({
      key: 'intensive',
      badge_ar: 'تحفيز والتزام أسبوعي',
      badge_en: 'Weekly Motivation',
      popular: false,
      original_monthly_rate_usd: 100,
      pricing_matrix: {
        '1': { EGP: 1798, SAR: 398, AED: 398, USD: 100 },
        '3': { EGP: 2699, SAR: 599, AED: 599, USD: 149 },
        '6': { EGP: 4899, SAR: 1099, AED: 1099, USD: 279, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 8299, SAR: 1999, AED: 1899, USD: 499, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: ['جلستان استشارة أسبوعياً'],
      clinical_features_en: ['Two video sessions monthly'],
    }),
  },
  {
    name: CARE_PACKAGE_ITEM_CODES.VIP,
    item_code: CARE_PACKAGE_ITEM_CODES.VIP,
    item_name: 'باقة VIP النخبة',
    marketing_title_ar: 'باقة VIP النخبة',
    marketing_title_en: 'VIP Elite Concierge',
    marketing_subtitle_ar: 'إدارة صحية شاملة تناسب رجال الأعمال وأصحاب الجداول المزدحمة',
    marketing_subtitle_en: 'Elite executive healthcare management for busy professionals',
    page_content: JSON.stringify({
      key: 'vip',
      badge_ar: 'رعاية استثنائية لكبار الشخصيات',
      badge_en: 'VIP Elite Concierge',
      popular: false,
      original_monthly_rate_usd: 266,
      pricing_matrix: {
        '1': { EGP: 4132, SAR: 998, AED: 998, USD: 266 },
        '3': { EGP: 6199, SAR: 1499, AED: 1499, USD: 399 },
        '6': { EGP: 11199, SAR: 2699, AED: 2799, USD: 749, badge_ar: 'توفير إضافي', badge_en: 'Extra Savings' },
        '12': { EGP: 18899, SAR: 4999, AED: 4999, USD: 1299, badge_ar: 'أفضل قيمة', badge_en: 'Best Value' },
      },
      clinical_features_ar: ['كونسيرج على مدار الساعة'],
      clinical_features_en: ['24/7 Concierge care'],
    }),
  },
];

describe('getPortalCarePackages Service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches care packages from ERPNext and maps them in the canonical order', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValue(mockItemsResponse as never);

    const packages = await getPortalCarePackages({ lang: 'ar' });

    expect(packages).toHaveLength(4);
    expect(packages[0].id).toBe(CARE_PACKAGE_ITEM_CODES.BASIC);
    expect(packages[0].key).toBe('basic');
    expect(packages[1].id).toBe(CARE_PACKAGE_ITEM_CODES.COMPREHENSIVE);
    expect(packages[1].popular).toBe(true);
    expect(packages[2].id).toBe(CARE_PACKAGE_ITEM_CODES.INTENSIVE);
    expect(packages[3].id).toBe(CARE_PACKAGE_ITEM_CODES.VIP);
  });

  it('correctly calculates multi-duration prices, discounts, and monthly equivalents', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValue(mockItemsResponse as never);

    const packages = await getPortalCarePackages({ lang: 'ar' });
    const basic = packages[0];

    // 1-month verification
    const egp1m = basic.durations['1'].EGP;
    expect(egp1m.totalRaw).toBe(598);
    expect(egp1m.monthlyRaw).toBe(598);
    expect(egp1m.discountPercent).toBe(0);

    // 3-months verification: 1m base = 598 -> 3m original = 598 * 3 = 1794. Bundle = 899
    // discount = round(((1794 - 899) / 1794) * 100) = 50%
    const egp3m = basic.durations['3'].EGP;
    expect(egp3m.totalRaw).toBe(899);
    expect(egp3m.originalRaw).toBe(1794);
    expect(egp3m.discountPercent).toBe(50);
    expect(egp3m.monthlyRaw).toBe(Math.round(899 / 3)); // 300

    // 6-months verification: 6m original = 598 * 6 = 3588. Bundle = 1599.
    // discount = round(((3588 - 1599) / 3588) * 100) = 55%
    const egp6m = basic.durations['6'].EGP;
    expect(egp6m.totalRaw).toBe(1599);
    expect(egp6m.originalRaw).toBe(3588);
    expect(egp6m.discountPercent).toBe(55);
    expect(egp6m.monthlyRaw).toBe(Math.round(1599 / 6)); // 267
    expect(egp6m.badge).toBe('توفير إضافي');

    // 12-months verification: 12m original = 598 * 12 = 7176. Bundle = 2699.
    // discount = round(((7176 - 2699) / 7176) * 100) = 62%
    const egp12m = basic.durations['12'].EGP;
    expect(egp12m.totalRaw).toBe(2699);
    expect(egp12m.originalRaw).toBe(7176);
    expect(egp12m.discountPercent).toBe(62);
    expect(egp12m.badge).toBe('أفضل قيمة');
  });

  it('supports English localization for titles, badges, and features', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValue(mockItemsResponse as never);

    const packages = await getPortalCarePackages({ lang: 'en' });
    const comp = packages[1];

    expect(comp.title).toBe('Comprehensive Care Plan 🌟');
    expect(comp.subtitle).toBe('Highly recommended medically for chronic conditions');
    expect(comp.badge).toBe('Most Popular 🌟');
    expect(comp.features).toContain('Video consultation');
    expect(comp.durations['6'].USD.badge).toBe('Extra Savings');
  });

  it('fails loud when an item has missing or corrupt page_content', async () => {
    const corruptItems = [
      {
        ...mockItemsResponse[0],
        page_content: 'NOT_VALID_JSON',
      },
    ];
    vi.spyOn(erpnext, 'get').mockResolvedValue(corruptItems as never);

    await expect(getPortalCarePackages({ lang: 'ar' })).rejects.toThrow();
  });

  it('fails loud when ERPNext returns empty items or missing required packages', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValue([] as never);

    await expect(getPortalCarePackages({ lang: 'ar' })).rejects.toThrow();
  });

  it.runIf(Boolean(process.env.ERPNEXT_API_KEY))(
    'fetches live care packages directly from ERPNext server',
    async () => {
      // Direct live network call to ERPNext
      const livePackages = await getPortalCarePackages({ lang: 'ar' });

      expect(livePackages).toHaveLength(4);
      expect(livePackages.map((p) => p.id)).toEqual([
        CARE_PACKAGE_ITEM_CODES.BASIC,
        CARE_PACKAGE_ITEM_CODES.COMPREHENSIVE,
        CARE_PACKAGE_ITEM_CODES.INTENSIVE,
        CARE_PACKAGE_ITEM_CODES.VIP,
      ]);

      const basic = livePackages[0];
      expect(basic.durations['1'].EGP.totalRaw).toBe(598);
      expect(basic.durations['3'].EGP.totalRaw).toBe(899);
      expect(basic.durations['6'].EGP.totalRaw).toBe(1599);
      expect(basic.durations['12'].EGP.totalRaw).toBe(2699);

      const comp = livePackages[1];
      expect(comp.popular).toBe(true);
      expect(comp.durations['1'].EGP.totalRaw).toBe(1132);
      expect(comp.durations['3'].EGP.totalRaw).toBe(1699);
      expect(comp.durations['6'].EGP.totalRaw).toBe(2999);
      expect(comp.durations['12'].EGP.totalRaw).toBe(4899);
    }
  );
});
