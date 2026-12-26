import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/portal/library/[itemCode]/access/route';
import { auth } from '@/auth';
import { getPatientProfile, getCustomerPurchasedItems, getRawStoreProducts } from '@/lib/erpnext/services';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: vi.fn(),
  getCustomerPurchasedItems: vi.fn(),
  getRawStoreProducts: vi.fn(),
  resolvePatientByIdentifier: vi.fn(),
}));

vi.mock('@/modules/subscriptions/infrastructure/erpnext-subscription.gateway', () => ({
  erpnextSubscriptionGateway: {
    getActiveSubscriptionForCustomer: vi.fn().mockResolvedValue(null),
  },
}));

describe('Library Access Route Handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockItem = {
    name: 'prod_secrets',
    item_code: 'prod_secrets',
    item_name: 'Secrets of Weight',
    item_group: 'Products',
    digital_file_url: 'https://erpn.nutri-shift.com/files/secrets-baseVersion.html',
    digital_files: JSON.stringify({
      base: 'https://erpn.nutri-shift.com/files/secrets-baseVersion.html',
      'egyptian-male': 'https://erpn.nutri-shift.com/files/secrets-egyptian-male.html',
      'egyptian-female': 'https://erpn.nutri-shift.com/files/secrets-egyptian-female.html',
      'saudi-male': 'https://erpn.nutri-shift.com/files/secrets-saudi-male.html',
      'saudi-female': 'https://erpn.nutri-shift.com/files/secrets-saudi-female.html',
      pdf: 'https://erpn.nutri-shift.com/files/secrets-guide.pdf',
    }),
    item_slug: 'secrets-of-weight',
  };

  it('returns 401 Unauthorized when session is missing', async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);

    const req = new NextRequest('http://localhost/api/portal/library/prod_secrets/access');
    const res = await GET(req, { params: Promise.resolve({ itemCode: 'prod_secrets' }) });

    expect(res.status).toBe(401);
  });

  it('returns 403 Forbidden when user has not purchased the item', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { patient_id: 'PAT-001', name: 'Test User' },
    } as never);

    vi.mocked(getPatientProfile).mockResolvedValueOnce({
      name: 'PAT-001',
      customer: 'CUST-001',
      custom_subscription_tier: 'free',
      sex: 'Male',
      country: 'Egypt',
    } as never);

    vi.mocked(getCustomerPurchasedItems).mockResolvedValueOnce([]); // Nothing purchased

    const req = new NextRequest('http://localhost/api/portal/library/prod_secrets/access');
    const res = await GET(req, { params: Promise.resolve({ itemCode: 'prod_secrets' }) });

    expect(res.status).toBe(403);
  });

  it('redirects to the personalized localized variant when purchased', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { patient_id: 'PAT-001', name: 'Test User' },
    } as never);

    vi.mocked(getPatientProfile).mockResolvedValueOnce({
      name: 'PAT-001',
      customer: 'CUST-001',
      custom_subscription_tier: 'free',
      sex: 'Female',
      country: 'Egypt',
    } as never);

    vi.mocked(getCustomerPurchasedItems).mockResolvedValueOnce([
      {
        id: 'prod_secrets',
        itemCode: 'prod_secrets',
        itemSlug: 'secrets-of-weight',
        title: 'أسرار الوزن',
        sub: '',
        purchaseDate: '2026-10-25',
        accessType: 'purchased',
        allowDownload: true,
        format: 'html_interactive',
      },
    ]);

    vi.mocked(getRawStoreProducts).mockResolvedValueOnce([mockItem as never]);

    const req = new NextRequest('http://localhost/api/portal/library/prod_secrets/access?action=view');
    const res = await GET(req, { params: Promise.resolve({ itemCode: 'prod_secrets' }) });

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toBe('https://erpn.nutri-shift.com/files/secrets-egyptian-female.html');
  });

  it('selects PDF variant when action is download and pdf exists', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { patient_id: 'PAT-001', name: 'Test User' },
    } as never);

    vi.mocked(getPatientProfile).mockResolvedValueOnce({
      name: 'PAT-001',
      customer: 'CUST-001',
      custom_subscription_tier: 'free',
      sex: 'Male',
      country: 'Saudi Arabia',
    } as never);

    vi.mocked(getCustomerPurchasedItems).mockResolvedValueOnce([
      {
        id: 'prod_secrets',
        itemCode: 'prod_secrets',
        itemSlug: 'secrets-of-weight',
        title: 'أسرار الوزن',
        sub: '',
        purchaseDate: '2026-10-25',
        accessType: 'purchased',
        allowDownload: true,
        format: 'html_interactive',
      },
    ]);

    vi.mocked(getRawStoreProducts).mockResolvedValueOnce([mockItem as never]);

    const req = new NextRequest('http://localhost/api/portal/library/prod_secrets/access?action=download');
    const res = await GET(req, { params: Promise.resolve({ itemCode: 'prod_secrets' }) });

    expect(res.status).toBe(307);
    expect(res.headers.get('Location')).toBe('https://erpn.nutri-shift.com/files/secrets-guide.pdf');
  });

  it('returns 403 when action is download and allowDownload is false', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { patient_id: 'PAT-001', name: 'Test User' },
    } as never);

    vi.mocked(getPatientProfile).mockResolvedValueOnce({
      name: 'PAT-001',
      customer: 'CUST-001',
      custom_subscription_tier: 'free',
      sex: 'Male',
      country: 'Egypt',
    } as never);

    vi.mocked(getCustomerPurchasedItems).mockResolvedValueOnce([
      {
        id: 'prod_secrets',
        itemCode: 'prod_secrets',
        itemSlug: 'secrets-of-weight',
        title: 'أسرار الوزن',
        sub: '',
        purchaseDate: '2026-10-25',
        accessType: 'admin_grant',
        allowDownload: false,
        format: 'html_interactive',
      },
    ]);

    const req = new NextRequest('http://localhost/api/portal/library/prod_secrets/access?action=download');
    const res = await GET(req, { params: Promise.resolve({ itemCode: 'prod_secrets' }) });

    expect(res.status).toBe(403);
  });
});
