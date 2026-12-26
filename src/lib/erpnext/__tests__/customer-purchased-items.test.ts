import { beforeEach, describe, expect, it, vi } from 'vitest';

const erpGetMock = vi.fn();

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: (...args: unknown[]) => erpGetMock(...args),
  },
}));

vi.mock('@/lib/timezone', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/timezone')>();
  return {
    ...actual,
    getClinicToday: () => '2026-12-26',
  };
});

import { getCustomerPurchasedItems } from '../services';

const STORE_ITEMS = [
  {
    name: 'BOOK-PAID',
    item_code: 'BOOK-PAID',
    item_name: 'Paid Book',
    item_group: 'Digital Products',
    description: 'Paid description',
    is_digital_product: 1,
  },
  {
    name: 'BOOK-GIFT',
    item_code: 'BOOK-GIFT',
    item_name: 'Gifted Book',
    item_group: 'Digital Products',
    description: 'Gifted description',
    is_digital_product: 1,
  },
  {
    name: 'BOOK-EXPIRED',
    item_code: 'BOOK-EXPIRED',
    item_name: 'Expired Book',
    item_group: 'Digital Products',
    description: 'Expired description',
    is_digital_product: 1,
  },
];

describe('getCustomerPurchasedItems', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns assigned digital products with admin_grant even when customer has 0 Sales Invoices', async () => {
    erpGetMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/resource/Item?')) {
        return STORE_ITEMS;
      }
      if (url.startsWith('/api/resource/Sales Invoice?')) {
        return [];
      }
      if (url.startsWith('/api/resource/Customer/CUST-ZERO')) {
        return {
          name: 'CUST-ZERO',
          custom_assigned_digital_products: [
            {
              item_code: 'BOOK-GIFT',
              assigned_date: '2026-12-20',
              valid_until: '2027-01-01',
              allow_download: 0,
            },
            {
              item_code: 'BOOK-EXPIRED',
              assigned_date: '2025-01-01',
              valid_until: '2026-01-01',
              allow_download: 1,
            },
          ],
        };
      }
      return [];
    });

    const items = await getCustomerPurchasedItems('CUST-ZERO', 'free');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      itemCode: 'BOOK-GIFT',
      accessType: 'admin_grant',
      allowDownload: false,
      purchaseDate: '2026-12-20',
    });
  });

  it('marks invoiced items as purchased (download allowed) and assigned-only items as admin_grant', async () => {
    erpGetMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/resource/Item?')) {
        return STORE_ITEMS;
      }
      if (url.startsWith('/api/resource/Sales Invoice?')) {
        return [{ name: 'SINV-001', posting_date: '2026-12-10' }];
      }
      if (url.startsWith('/api/resource/Sales Invoice/SINV-001')) {
        return { name: 'SINV-001', items: [{ item_code: 'BOOK-PAID' }] };
      }
      if (url.startsWith('/api/resource/Customer/CUST-MIX')) {
        return {
          name: 'CUST-MIX',
          custom_assigned_digital_products: [
            { item_code: 'BOOK-PAID', allow_download: 0 },
            { item_code: 'BOOK-GIFT', assigned_date: '2026-12-22', allow_download: 1 },
          ],
        };
      }
      return [];
    });

    const items = await getCustomerPurchasedItems('CUST-MIX', 'free');
    const paid = items.find((i) => i.itemCode === 'BOOK-PAID');
    const gift = items.find((i) => i.itemCode === 'BOOK-GIFT');

    expect(paid).toMatchObject({ accessType: 'purchased', allowDownload: true });
    expect(gift).toMatchObject({ accessType: 'admin_grant', allowDownload: true });
  });
});
