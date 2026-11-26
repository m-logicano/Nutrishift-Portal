import { describe, it, expect, vi, beforeEach } from 'vitest';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { ERPNextSubscriptionGateway } from '../erpnext-subscription.gateway';

vi.mock('server-only', () => ({}));

const mockCompanyProfile = {
  companyName: 'NutriShift Clinic',
  abbr: 'NS',
};

vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: vi.fn(async () => mockCompanyProfile),
    resolvePaymentAccount: vi.fn(() => '1110 - Cash & Bank - NS'),
  },
}));

describe('ERPNextSubscriptionGateway (Customer-owned native Subscription)', () => {
  const gateway = new ERPNextSubscriptionGateway();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('batch-fetches ERPNext Subscriptions by Customer IDs and prioritizes Active over Cancelled', async () => {
    let requestedEndpoint = '';
    vi.spyOn(erpnext, 'get').mockImplementation(async (endpoint: string) => {
      requestedEndpoint = endpoint;
      return [
        {
          name: 'SUB-OLD',
          party: 'CUST-1',
          status: 'Cancelled',
          start_date: '2026-01-01',
          end_date: '2026-02-01',
          plan: 'SRV-NUTRI-PLAN-BASIC-1M',
          cancel_at_period_end: 1,
        },
        {
          name: 'SUB-ACTIVE',
          party: 'CUST-1',
          status: 'Active',
          start_date: '2026-11-01',
          end_date: '2027-02-01',
          plan: 'SRV-NUTRI-PLAN-COMP-3M',
          cancel_at_period_end: 1,
        },
        {
          name: 'SUB-STRIPE',
          party: 'CUST-2',
          status: 'Active',
          start_date: '2026-11-10',
          current_invoice_end: '2026-12-10',
          plan: 'price_1UGl0XL7SYUgky9ocZyFNklR',
          cancel_at_period_end: 0,
        },
      ] as never;
    });

    const map = await gateway.getActiveSubscriptionsByCustomers([
      'CUST-1',
      'CUST-2',
      'CUST-1',
    ]);

    const decoded = decodeURIComponent(requestedEndpoint);
    expect(decoded).toContain('/api/resource/Subscription?');
    expect(decoded).toContain('"party_type","=","Customer"');
    expect(decoded).toContain('`tabSubscription Plan Detail`.plan');

    expect(map.get('CUST-1')).toEqual({
      id: 'SUB-ACTIVE',
      customerId: 'CUST-1',
      tier: 'vip',
      planName: 'SRV-NUTRI-PLAN-COMP-3M',
      erpnextStatus: 'Active',
      startDate: '2026-11-01',
      expiresAt: '2027-02-01',
      cancelAtPeriodEnd: true,
    });

    expect(map.get('CUST-2')).toEqual({
      id: 'SUB-STRIPE',
      customerId: 'CUST-2',
      tier: 'elite',
      planName: 'price_1UGl0XL7SYUgky9ocZyFNklR',
      erpnextStatus: 'Active',
      startDate: '2026-11-10',
      expiresAt: '2026-12-10',
      cancelAtPeriodEnd: false,
    });
  });

  it('fails loudly when ERPNext Subscription query fails', async () => {
    vi.spyOn(erpnext, 'get').mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/Subscription', 'ERPNext failure')
    );

    await expect(
      gateway.getActiveSubscriptionsByCustomers(['CUST-1'])
    ).rejects.toThrow(ERPNextApiError);
  });

  it('creates a native ERPNext Subscription linked to Customer when none exists', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValueOnce([] as never);
    const postSpy = vi.spyOn(erpnext, 'post').mockResolvedValueOnce({
      name: 'SUB-NEW-1',
      party: 'CUST-9',
      status: 'Active',
      start_date: '2026-11-18',
      end_date: '2027-02-16',
      cancel_at_period_end: 1,
    } as never);

    const sub = await gateway.activateCustomerSubscription({
      customerId: 'CUST-9',
      planTier: 'intensive',
      durationMonths: 3,
      startDate: '2026-11-18',
      endDate: '2027-02-16',
    });

    expect(postSpy).toHaveBeenCalledWith(
      '/api/resource/Subscription',
      expect.anything(),
      expect.objectContaining({
        party_type: 'Customer',
        party: 'CUST-9',
        company: 'NutriShift Clinic',
        start_date: '2026-11-18',
        end_date: '2027-02-16',
        submit_invoice: 0,
        cancel_at_period_end: 1,
        plans: [{ plan: 'SRV-NUTRI-PLAN-INT-3M', qty: 1 }],
      })
    );
    expect(sub.id).toBe('SUB-NEW-1');
    expect(sub.tier).toBe('intensive');
  });

  it('extends an existing active ERPNext Subscription instead of duplicating', async () => {
    vi.spyOn(erpnext, 'get').mockResolvedValueOnce([
      {
        name: 'SUB-EXIST-1',
        party: 'CUST-9',
        status: 'Active',
        start_date: '2026-10-01',
        end_date: '2026-12-01',
        plan: 'SRV-NUTRI-PLAN-COMP-1M',
        cancel_at_period_end: 1,
      },
    ] as never);
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'SUB-EXIST-1',
      status: 'Active',
      start_date: '2026-10-01',
      end_date: '2026-12-31',
      cancel_at_period_end: 1,
    } as never);

    const sub = await gateway.activateCustomerSubscription({
      customerId: 'CUST-9',
      planTier: 'vip',
      durationMonths: 1,
      startDate: '2026-11-18',
      endDate: '2026-12-31',
    });

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Subscription/SUB-EXIST-1',
      expect.anything(),
      expect.objectContaining({
        end_date: '2026-12-31',
        plans: [{ plan: 'SRV-NUTRI-PLAN-COMP-1M', qty: 1 }],
      })
    );
    expect(sub.expiresAt).toBe('2026-12-31');
  });

  it('syncPatientTierProjection updates only custom_subscription_tier and never writes custom_subscription_expires_at', async () => {
    const putSpy = vi.spyOn(erpnext, 'put').mockResolvedValueOnce({
      name: 'PAT-100',
    } as never);

    await gateway.syncPatientTierProjection('PAT-100', 'vip');

    expect(putSpy).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-100',
      expect.anything(),
      { custom_subscription_tier: 'vip' }
    );
  });
});
