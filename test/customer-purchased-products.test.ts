import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getStoreProducts, getCustomerPurchasedItems } from '@/lib/erpnext/services';
import { erpnext } from '@/lib/erpnext/client';

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Store & Purchased Items Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockItemDocs = [
    {
      name: 'prod_ideal-weight-secrets',
      item_code: 'prod_ideal-weight-secrets',
      item_name: 'Ideal Weight Secrets',
      item_group: 'Products',
      marketing_title_ar: 'كتيب 49 سراً للوزن المثالي',
      marketing_subtitle_ar: '49 سراً وحيلة عملية للوصول لوزنك المثالي بدون حرمان',
      highlights_ar: 'قواعد التثبيت\nبدائل وجبات المطاعم\nحلول ثبات الوزن',
      description: 'دليل عملي شامل',
      cover_image_url: 'https://erpn.nutri-shift.com/files/cover.jpg',
      digital_file_url: 'https://erpn.nutri-shift.com/files/secrets-egyptian-male.html',
      digital_files: JSON.stringify({
        base: 'secrets-baseVersion.html',
        'egyptian-male': 'secrets-egyptian-male.html',
      }),
      item_slug: 'ideal-weight-secrets-no-diet',
      standard_rate_egp: 199,
      standard_rate_sar: 15,
      standard_rate_usd: 4,
      is_published_on_web: 1,
      disabled: 0,
    },
    {
      name: 'prod_emotional-eating',
      item_code: 'prod_emotional-eating',
      item_name: 'Emotional Eating Control Tool',
      item_group: 'Products',
      marketing_title_ar: 'أداة التحكم في الأكل العاطفي',
      marketing_subtitle_ar: 'أداة عملية لإيقاف نوبات الأكل النفسي',
      highlights_ar: 'تمارين فورية\nتقنية الـ 10 دقائق',
      cover_image_url: 'https://erpn.nutri-shift.com/files/cover-eating.jpg',
      digital_file_url: 'https://erpn.nutri-shift.com/files/eating-tool.html',
      item_slug: 'magical-tool-for-controlling-emotional-eating',
      standard_rate_egp: 199,
      standard_rate_sar: 15,
      standard_rate_usd: 4,
      is_published_on_web: 1,
      disabled: 0,
    },
  ];

  it('getStoreProducts returns sanitized public store products', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce(mockItemDocs);
    vi.mocked(erpnext.get).mockResolvedValueOnce([
      { item_code: 'prod_ideal-weight-secrets', currency: 'EGP', price_list_rate: 199 },
      { item_code: 'prod_ideal-weight-secrets', currency: 'SAR', price_list_rate: 29 },
      { item_code: 'prod_ideal-weight-secrets', currency: 'AED', price_list_rate: 29 },
      { item_code: 'prod_ideal-weight-secrets', currency: 'USD', price_list_rate: 7.99 },
      { item_code: 'prod_emotional-eating', currency: 'EGP', price_list_rate: 199 },
      { item_code: 'prod_emotional-eating', currency: 'SAR', price_list_rate: 29 },
      { item_code: 'prod_emotional-eating', currency: 'AED', price_list_rate: 29 },
      { item_code: 'prod_emotional-eating', currency: 'USD', price_list_rate: 7.99 },
    ]);

    const prods = await getStoreProducts();

    expect(prods).toHaveLength(2);
    expect(prods[0].itemCode).toBe('prod_ideal-weight-secrets');
    expect(prods[0].title).toBe('كتيب 49 سراً للوزن المثالي');
    expect(prods[0].highlights).toEqual(['قواعد التثبيت', 'بدائل وجبات المطاعم', 'حلول ثبات الوزن']);
    // Verify real rates
    expect(prods[0].prices.EGP.current).toBe('199 ج.م');
    expect(prods[0].prices.SAR.current).toBe('29 ر.س');
    // Verify no private urls are present
    expect((prods[0] as Record<string, unknown>).digital_file_url).toBeUndefined();
    expect((prods[0] as Record<string, unknown>).digital_files).toBeUndefined();
  });

  it('getCustomerPurchasedItems matches items from Sales Invoice and child items', async () => {
    // 1. First erpnext.get call for getRawStoreProducts
    vi.mocked(erpnext.get).mockResolvedValueOnce(mockItemDocs);
    // 2. Second erpnext.get call for Sales Invoice list
    vi.mocked(erpnext.get).mockResolvedValueOnce([
      {
        name: 'ACC-SINV-2026-0001',
        customer: 'CUST-001',
        posting_date: '2026-10-20',
        grand_total: 199,
        status: 'Paid',
        currency: 'EGP',
      },
    ]);
    // 3. Third erpnext.get call for detailed parent Sales Invoice
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'ACC-SINV-2026-0001',
      items: [
        {
          item_code: 'prod_ideal-weight-secrets',
          item_name: 'Ideal Weight Secrets',
        },
      ],
    });

    const purchased = await getCustomerPurchasedItems('CUST-001');

    expect(purchased).toHaveLength(1);
    expect(purchased[0].itemCode).toBe('prod_ideal-weight-secrets');
    expect(purchased[0].title).toBe('كتيب 49 سراً للوزن المثالي');
    expect(purchased[0].accessType).toBe('purchased');
  });

  it('getCustomerPurchasedItems unlocks all guides automatically for VIP subscribers', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce(mockItemDocs);

    const purchased = await getCustomerPurchasedItems('CUST-001', 'vip');

    expect(purchased).toHaveLength(2);
    expect(purchased[0].accessType).toBe('subscription_included');
    expect(purchased[1].accessType).toBe('subscription_included');
  });
});
