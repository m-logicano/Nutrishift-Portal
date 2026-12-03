import { describe, it, expect, vi, beforeEach } from 'vitest';

const gatewayMocks = vi.hoisted(() => ({
  erpnextGet: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  isRedisAvailable: vi.fn(() => false),
}));

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react');
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: gatewayMocks.erpnextGet,
  },
}));

vi.mock('@/lib/redis/circuit', () => ({
  isRedisAvailable: gatewayMocks.isRedisAvailable,
}));

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: gatewayMocks.redisGet,
    set: gatewayMocks.redisSet,
  },
}));

import { CompanyAccountingProfileSchema } from '../domain/accounting.types';
import { CompanyAccountingGateway } from '../infrastructure/company-accounting.gateway';

describe('CompanyAccountingGateway', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates a correct CompanyAccountingProfile with digital accounts and cost centers', () => {
    const raw = {
      companyName: 'Nutrishift',
      abbr: 'NS',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Physical Clinic Operations - NS',
      digitalCostCenter: 'Global Digital Platform - NS',
      defaultReceivableAccount: '1310 - Debtors - NS',
      defaultIncomeAccount: '4115 - In-Clinic Consultation Fees - NS',
      defaultCashAccount: '1110 - Cash - NS',
      defaultBankAccount: '1210 - Banque Misr Operating Account - NS',
      stripeClearingAccount: '1250 - Stripe Clearing Account - NS',
      telehealthIncomeAccount: '4160 - Online & Telehealth Consultation Fees - NS',
      digitalSubscriptionIncomeAccount: '4170 - Digital SaaS Subscription Revenue - NS',
      digitalProductIncomeAccount: '4180 - Digital Products & Educational Guides - NS',
      paymentModeAccounts: {
        Cash: '1110 - Cash - NS',
        'Credit Card': '1210 - Banque Misr Operating Account - NS',
        Stripe: '1250 - Stripe Clearing Account - NS',
      },
    };

    const parsed = CompanyAccountingProfileSchema.parse(raw);
    expect(parsed.companyName).toBe('Nutrishift');
    expect(parsed.abbr).toBe('NS');
    expect(parsed.digitalCostCenter).toBe('Global Digital Platform - NS');
    expect(parsed.stripeClearingAccount).toBe('1250 - Stripe Clearing Account - NS');
  });

  it('resolves in-clinic consultation to 4115 for Arabic and English items', () => {
    const gateway = new CompanyAccountingGateway();
    const profile = CompanyAccountingProfileSchema.parse({
      companyName: 'Nutrishift',
      abbr: 'NS',
    });

    expect(gateway.resolveIncomeAccount('كشف استشاري', profile)).toBe(
      '4115 - In-Clinic Consultation Fees - NS'
    );
    expect(gateway.resolveIncomeAccount('General Consultation', profile)).toBe(
      '4115 - In-Clinic Consultation Fees - NS'
    );
    expect(gateway.resolveIncomeAccount('استشارة عيادة أول مرة', profile)).toBe(
      '4115 - In-Clinic Consultation Fees - NS'
    );
  });

  it('resolves telehealth, digital products, and digital subscriptions to distinct accounts', () => {
    const gateway = new CompanyAccountingGateway();
    const profile = CompanyAccountingProfileSchema.parse({
      companyName: 'Nutrishift',
      abbr: 'NS',
    });

    // Telehealth / Video
    expect(gateway.resolveIncomeAccount('telehealth_consultation', profile)).toBe(
      '4160 - Online & Telehealth Consultation Fees - NS'
    );
    expect(gateway.resolveIncomeAccount('كشف فيديو عن بعد', profile)).toBe(
      '4160 - Online & Telehealth Consultation Fees - NS'
    );

    // Digital Products
    expect(gateway.resolveIncomeAccount('metabolic_reset_guide_digital', profile)).toBe(
      '4180 - Digital Products & Educational Guides - NS'
    );
    expect(gateway.resolveIncomeAccount('دليل التغذية الإكلينيكية الرقمي', profile)).toBe(
      '4180 - Digital Products & Educational Guides - NS'
    );

    // Digital SaaS Subscriptions
    expect(gateway.resolveIncomeAccount('vip_subscription_saas', profile)).toBe(
      '4170 - Digital SaaS Subscription Revenue - NS'
    );
    expect(gateway.resolveIncomeAccount('starter_monthly_plan', profile)).toBe(
      '4170 - Digital SaaS Subscription Revenue - NS'
    );
  });

  it('resolves cost centers correctly for clinic vs digital', () => {
    const gateway = new CompanyAccountingGateway();
    const profile = CompanyAccountingProfileSchema.parse({
      companyName: 'Nutrishift',
      abbr: 'NS',
    });

    expect(gateway.resolveCostCenter('clinic', profile)).toBe(
      'Physical Clinic Operations - NS'
    );
    expect(gateway.resolveCostCenter('digital', profile)).toBe(
      'Global Digital Platform - NS'
    );
  });

  it('resolves payment mode accounts for Stripe, Cash, and Wire Transfer', () => {
    const gateway = new CompanyAccountingGateway();
    const profile = CompanyAccountingProfileSchema.parse({
      companyName: 'Nutrishift',
      abbr: 'NS',
      paymentModeAccounts: {
        'Wire Transfer': '1210 - Banque Misr Operating Account - NS',
      },
    });

    expect(gateway.resolvePaymentAccount('Stripe', profile)).toBe(
      '1250 - Stripe Clearing Account - NS'
    );
    expect(gateway.resolvePaymentAccount('Cash', profile)).toBe('1110 - Cash - NS');
    expect(gateway.resolvePaymentAccount('Wire Transfer', profile)).toBe(
      '1210 - Banque Misr Operating Account - NS'
    );
  });

  it('fetches only existing ERPNext Modes of Payment without 404 lookups', async () => {
    gatewayMocks.erpnextGet.mockImplementation(async (endpoint: string) => {
      if (endpoint.startsWith('/api/resource/Company/')) {
        return {
          name: 'Nutrishift',
          abbr: 'NS',
          default_currency: 'EGP',
        };
      }
      if (endpoint.startsWith('/api/resource/Mode of Payment?')) {
        return [{ name: 'Cash' }, { name: 'Stripe' }];
      }
      if (endpoint === '/api/resource/Mode of Payment/Cash') {
        return { name: 'Cash', accounts: [{ company: 'Nutrishift', default_account: '1110 - Cash - NS' }] };
      }
      if (endpoint === '/api/resource/Mode of Payment/Stripe') {
        return { name: 'Stripe', accounts: [{ company: 'Nutrishift', default_account: '1250 - Stripe Clearing Account - NS' }] };
      }
      throw new Error(`Unexpected endpoint lookup: ${endpoint}`);
    });

    const gateway = new CompanyAccountingGateway();
    const profile = await gateway.getActiveCompanyProfile('Nutrishift');

    expect(profile.paymentModeAccounts['Cash']).toBe('1110 - Cash - NS');
    expect(profile.paymentModeAccounts['Stripe']).toBe('1250 - Stripe Clearing Account - NS');
    expect(gatewayMocks.erpnextGet).not.toHaveBeenCalledWith(
      expect.stringContaining('Bank%20Transfer'),
      expect.anything(),
      expect.anything()
    );
  });
});
