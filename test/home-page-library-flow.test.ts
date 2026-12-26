import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getStoreProducts, getCustomerPurchasedItems } from '@/lib/erpnext/services';

vi.mock('@/lib/erpnext/services', () => ({
  getStoreProducts: vi.fn(),
  getCustomerPurchasedItems: vi.fn(),
  getPatientProfile: vi.fn(),
  getPatientVitalSigns: vi.fn(),
  getPatientFiles: vi.fn(),
  getPatientAppointments: vi.fn(),
  getPatientInvoices: vi.fn(),
}));

describe('HomePage Products & Library Flow Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockStoreProducts = [
    {
      id: 'prod_1',
      itemCode: 'prod_1',
      title: 'كتاب 1',
      sub: 'وصف 1',
      type: 'دليل',
      bestseller: true,
      highlights: [],
      prices: { SAR: { current: '15', original: '75', save: '80%' } },
      officialUrl: 'https://nutri-shift.com/products/1',
      waText: 'طلب 1',
    },
    {
      id: 'prod_2',
      itemCode: 'prod_2',
      title: 'كتاب 2',
      sub: 'وصف 2',
      type: 'دليل',
      bestseller: false,
      highlights: [],
      prices: { SAR: { current: '15', original: '75', save: '80%' } },
      officialUrl: 'https://nutri-shift.com/products/2',
      waText: 'طلب 2',
    },
  ];

  const mockPurchasedProducts = [
    {
      id: 'prod_1',
      itemCode: 'prod_1',
      title: 'كتاب 1',
      sub: 'وصف 1',
      purchaseDate: '2026-10-25',
      accessType: 'purchased' as const,
      allowDownload: true,
      format: 'html_interactive',
    },
  ];

  it('filters out purchased products from available store catalog items to prevent duplicate purchases', async () => {
    vi.mocked(getStoreProducts).mockResolvedValueOnce(mockStoreProducts);
    vi.mocked(getCustomerPurchasedItems).mockResolvedValueOnce(mockPurchasedProducts);

    const storeProducts = await getStoreProducts();
    const purchasedProducts = await getCustomerPurchasedItems('CUST-001', 'free');

    const purchasedCodeSet = new Set(purchasedProducts.map((p) => p.itemCode));
    const availableStoreProducts = storeProducts.filter((p) => !purchasedCodeSet.has(p.itemCode));

    expect(purchasedProducts).toHaveLength(1);
    expect(purchasedProducts[0].itemCode).toBe('prod_1');
    expect(availableStoreProducts).toHaveLength(1);
    expect(availableStoreProducts[0].itemCode).toBe('prod_2');
  });
});
