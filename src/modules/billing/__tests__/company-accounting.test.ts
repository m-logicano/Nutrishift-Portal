import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CompanyAccountingProfileSchema } from '../domain/accounting.types';
import { CompanyAccountingGateway } from '../infrastructure/company-accounting.gateway';

describe('CompanyAccountingGateway', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates a correct CompanyAccountingProfile', () => {
    const raw = {
      companyName: 'Nutrishift',
      abbr: 'NS',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NS',
      defaultReceivableAccount: '1310 - Debtors - NS',
      defaultIncomeAccount: '4115 - In-Clinic Consultation Fees - NS',
      defaultCashAccount: '1110 - Cash - NS',
      defaultBankAccount: '1120 - Bank - NS',
      paymentModeAccounts: {
        Cash: '1110 - Cash - NS',
        'Credit Card': '1120 - Bank - NS',
      },
    };

    const parsed = CompanyAccountingProfileSchema.parse(raw);
    expect(parsed.companyName).toBe('Nutrishift');
    expect(parsed.abbr).toBe('NS');
    expect(parsed.paymentModeAccounts['Cash']).toBe('1110 - Cash - NS');
  });

  it('resolves income account dynamically using abbreviation without hardcoded suffix', () => {
    const gateway = new CompanyAccountingGateway();
    const profile = {
      companyName: 'Nutrishift',
      abbr: 'NS',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NS',
      defaultReceivableAccount: '1310 - Debtors - NS',
      defaultIncomeAccount: '4115 - In-Clinic Consultation Fees - NS',
      defaultCashAccount: '1110 - Cash - NS',
      defaultBankAccount: '1120 - Bank - NS',
      paymentModeAccounts: {},
      cachedAt: Date.now(),
    };

    const account = gateway.resolveIncomeAccount('srv_followup', profile);
    expect(account).toContain(' - NS');
    expect(account).toContain('Follow-up');
  });

  it('resolves payment mode account using profile mapping', () => {
    const gateway = new CompanyAccountingGateway();
    const profile = {
      companyName: 'Nutrishift',
      abbr: 'NS',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NS',
      defaultReceivableAccount: '1310 - Debtors - NS',
      defaultIncomeAccount: '4115 - In-Clinic Consultation Fees - NS',
      defaultCashAccount: '1110 - Cash - NS',
      defaultBankAccount: '1120 - Bank - NS',
      paymentModeAccounts: {
        Cash: '1110 - Cash - NS',
        'Credit Card': '1120 - Bank - NS',
        Card: '1120 - Bank - NS',
      },
      cachedAt: Date.now(),
    };

    expect(gateway.resolvePaymentAccount('Cash', profile)).toBe('1110 - Cash - NS');
    expect(gateway.resolvePaymentAccount('Card', profile)).toBe('1120 - Bank - NS');
  });
});
