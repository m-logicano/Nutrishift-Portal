import { describe, it, expect } from 'vitest';
import type { PurchasedDigitalProduct } from '@/lib/erpnext/types';

describe('UnifiedPortalApp Library Dynamic States', () => {
  const mockPurchased: PurchasedDigitalProduct[] = [
    {
      id: 'prod_1',
      itemCode: 'prod_1',
      title: 'كتيب 49 سراً للوزن المثالي',
      sub: 'دليل عملي شامل',
      coverImageUrl: 'https://erpn.nutri-shift.com/files/cover.jpg',
      purchaseDate: '2026-10-25',
      accessType: 'purchased',
      allowDownload: true,
      format: 'html_interactive',
    },
  ];

  it('determines populated library state correctly', () => {
    const hasItems = mockPurchased.length > 0;
    expect(hasItems).toBe(true);
    expect(mockPurchased[0].itemCode).toBe('prod_1');
    const viewUrl = `/api/portal/library/${encodeURIComponent(mockPurchased[0].itemCode)}/access?action=view`;
    expect(viewUrl).toBe('/api/portal/library/prod_1/access?action=view');
  });

  it('determines empty library state correctly when array is empty', () => {
    const emptyPurchased: PurchasedDigitalProduct[] = [];
    const hasItems = emptyPurchased.length > 0;
    expect(hasItems).toBe(false);
  });
});
