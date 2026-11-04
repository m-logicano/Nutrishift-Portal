import 'server-only';

import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { ERPNEXT_CONFIG } from '@/config/erpnext';
import {
  type CompanyAccountingProfile,
  CompanyAccountingProfileSchema,
  ERPNextCompanyDocSchema,
  type ERPNextCompanyDoc,
} from '../domain/accounting.types';
import { z } from 'zod';

const ModeOfPaymentDocSchema = z.object({
  name: z.string(),
  accounts: z.array(
    z.object({
      company: z.string(),
      default_account: z.string(),
    })
  ).default([]),
});

export class CompanyAccountingGateway {
  /**
   * Retrieves the live accounting profile for the active clinic company, cached in Redis.
   */
  async getActiveCompanyProfile(companyName?: string): Promise<CompanyAccountingProfile> {
    const targetCompany = companyName || ERPNEXT_CONFIG.defaultCompany;
    const redisKey = ERPNEXT_CONFIG.redisKeys.companyProfile(targetCompany);

    // 1. Try Redis Cache
    try {
      const cached = await redis.get(redisKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        return CompanyAccountingProfileSchema.parse(parsed);
      }
    } catch (cacheErr) {
      console.warn(`[CompanyAccountingGateway] Redis read error for ${targetCompany}:`, cacheErr);
    }

    // 2. Fetch live Company Doc from ERPNext
    const companyDoc = await erpnext.get<ERPNextCompanyDoc>(
      `/api/resource/Company/${encodeURIComponent(targetCompany)}`,
      ERPNextCompanyDocSchema,
      { tags: [`company-${targetCompany}`], revalidate: 300 }
    );

    // 3. Resolve accounts for common modes of payment
    const paymentModes = ['Cash', 'Credit Card', 'Bank Transfer', 'InstaPay', 'Vodafone Cash'];
    const paymentModeAccounts: Record<string, string> = {};

    await Promise.all(
      paymentModes.map(async (mode) => {
        try {
          const mopDoc = await erpnext.get<z.infer<typeof ModeOfPaymentDocSchema>>(
            `/api/resource/Mode of Payment/${encodeURIComponent(mode)}`,
            ModeOfPaymentDocSchema,
            { tags: [`mop-${mode}`], revalidate: 300 }
          );
          const matched = mopDoc.accounts.find((acc) => acc.company === targetCompany);
          if (matched && matched.default_account) {
            paymentModeAccounts[mode] = matched.default_account;
            if (mode === 'Credit Card') {
              paymentModeAccounts['Card'] = matched.default_account;
            }
          }
        } catch {
          // If mode not found, fallback will handle it
        }
      })
    );

    const abbr = companyDoc.abbr;
    const defaultReceivable = companyDoc.default_receivable_account || `1310 - Debtors - ${abbr}`;
    const defaultCash = companyDoc.default_cash_account || paymentModeAccounts['Cash'] || `1110 - Cash - ${abbr}`;
    const defaultBank = companyDoc.default_bank_account || paymentModeAccounts['Credit Card'] || `1210 - Banque Misr Operating Account - ${abbr}`;
    const defaultIncome = companyDoc.default_income_account || `4115 - In-Clinic Consultation Fees - ${abbr}`;
    const defaultCostCenter = companyDoc.cost_center || `Main - ${abbr}`;

    if (!paymentModeAccounts['Cash'] && defaultCash) {
      paymentModeAccounts['Cash'] = defaultCash;
    }
    if (!paymentModeAccounts['Card'] && defaultBank) {
      paymentModeAccounts['Card'] = defaultBank;
      paymentModeAccounts['Credit Card'] = defaultBank;
    }

    const profile: CompanyAccountingProfile = {
      companyName: companyDoc.name,
      abbr,
      defaultCurrency: companyDoc.default_currency || 'EGP',
      defaultCostCenter,
      defaultReceivableAccount: defaultReceivable,
      defaultIncomeAccount: defaultIncome,
      defaultCashAccount: defaultCash,
      defaultBankAccount: defaultBank,
      paymentModeAccounts,
      cachedAt: Date.now(),
    };

    // 4. Save to Redis with 1 hour TTL
    try {
      await redis.set(redisKey, JSON.stringify(profile), 'EX', ERPNEXT_CONFIG.accountingCacheTtl);
    } catch (saveErr) {
      console.warn(`[CompanyAccountingGateway] Redis save error for ${targetCompany}:`, saveErr);
    }

    return profile;
  }

  /**
   * Dynamically resolves the Income Account for a service/item code based on the company's abbreviation.
   */
  resolveIncomeAccount(itemCode?: string, profile?: CompanyAccountingProfile): string {
    const abbr = profile?.abbr || 'NS';
    if (!itemCode) {
      return profile?.defaultIncomeAccount || `4115 - In-Clinic Consultation Fees - ${abbr}`;
    }

    const code = itemCode.toLowerCase();
    if (code.includes('revisit') || code.includes('follow') || code.includes('اعادة')) {
      return `4125 - Patient Revisit & Follow-up Fees - ${abbr}`;
    }
    if (code.includes('inbody') || code.includes('lab') || code.includes('تحليل')) {
      return `4130 - InBody Body Composition Analysis Fees - ${abbr}`;
    }
    if (code.includes('package') || code.includes('sub') || code.includes('باقة')) {
      return `4140 - Clinical Nutrition Package Subscriptions - ${abbr}`;
    }

    return profile?.defaultIncomeAccount || `4115 - In-Clinic Consultation Fees - ${abbr}`;
  }

  /**
   * Dynamically resolves the Asset Account (Cash/Bank) for a given payment mode.
   */
  resolvePaymentAccount(paymentMode: string, profile: CompanyAccountingProfile): string {
    if (profile.paymentModeAccounts[paymentMode]) {
      return profile.paymentModeAccounts[paymentMode];
    }

    const norm = paymentMode.toLowerCase();
    if (norm.includes('cash') || norm.includes('نقد')) {
      return profile.defaultCashAccount;
    }

    return profile.defaultBankAccount || profile.defaultCashAccount;
  }
}

export const companyAccountingGateway = new CompanyAccountingGateway();
