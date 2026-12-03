import 'server-only';

import { cache } from 'react';
import { erpnext } from '@/lib/erpnext/client';
import { isRedisAvailable } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import { ERPNEXT_CONFIG } from '@/config/erpnext';
import {
  type CompanyAccountingProfile,
  CompanyAccountingProfileSchema,
  ERPNextCompanyDocSchema,
  type ERPNextCompanyDoc,
} from '../domain/accounting.types';
import { z } from 'zod';

const KNOWN_PAYMENT_MODES = [
  'Cash',
  'Credit Card',
  'Bank Transfer',
  'Wire Transfer',
  'InstaPay',
  'Vodafone Cash',
  'Stripe',
] as const;

const ModeOfPaymentListSchema = z.array(z.object({ name: z.string() }));

const ModeOfPaymentDocSchema = z.object({
  name: z.string(),
  accounts: z.array(
    z.object({
      company: z.string(),
      default_account: z.string(),
    })
  ).default([]),
});

const getCachedProfilePerRequest = cache(
  async (gateway: CompanyAccountingGateway, targetCompany: string): Promise<CompanyAccountingProfile> =>
    gateway.fetchActiveCompanyProfileUncached(targetCompany)
);

export class CompanyAccountingGateway {
  /**
   * Retrieves the live accounting profile for the active clinic company,
   * deduplicated per request via React cache() and cached in Redis.
   */
  async getActiveCompanyProfile(companyName?: string): Promise<CompanyAccountingProfile> {
    const targetCompany = companyName || ERPNEXT_CONFIG.defaultCompany;
    return getCachedProfilePerRequest(this, targetCompany);
  }

  private async readCachedProfile(redisKey: string, targetCompany: string): Promise<CompanyAccountingProfile | null> {
    if (!isRedisAvailable()) {
      return null;
    }
    try {
      const cached = await redis.get(redisKey);
      return cached ? CompanyAccountingProfileSchema.parse(JSON.parse(cached)) : null;
    } catch (cacheErr) {
      console.warn(`[CompanyAccountingGateway] Redis read error for ${targetCompany}:`, cacheErr);
      return null;
    }
  }

  private async writeCachedProfile(redisKey: string, targetCompany: string, profile: CompanyAccountingProfile): Promise<void> {
    if (!isRedisAvailable()) {
      return;
    }
    try {
      await redis.set(redisKey, JSON.stringify(profile), 'EX', ERPNEXT_CONFIG.accountingCacheTtl);
    } catch (saveErr) {
      console.warn(`[CompanyAccountingGateway] Redis save error for ${targetCompany}:`, saveErr);
    }
  }

  private async resolveModesToFetch(): Promise<readonly string[]> {
    try {
      const existing = await erpnext.get<Array<z.infer<typeof ModeOfPaymentListSchema>[number]>>(
        '/api/resource/Mode of Payment?fields=["name"]&limit_page_length=50',
        ModeOfPaymentListSchema,
        { tags: ['mode-of-payment-list'], revalidate: 300 }
      );
      const existingNames = new Set(existing.map((entry) => entry.name));
      return KNOWN_PAYMENT_MODES.filter((mode) => existingNames.has(mode));
    } catch {
      return KNOWN_PAYMENT_MODES;
    }
  }

  private async fetchPaymentModeAccounts(targetCompany: string): Promise<Record<string, string>> {
    const modesToFetch = await this.resolveModesToFetch();
    const paymentModeAccounts: Record<string, string> = {};

    await Promise.all(
      modesToFetch.map(async (mode) => {
        try {
          const mopDoc = await erpnext.get<z.infer<typeof ModeOfPaymentDocSchema>>(
            `/api/resource/Mode of Payment/${encodeURIComponent(mode)}`,
            ModeOfPaymentDocSchema,
            { tags: [`mop-${mode}`], revalidate: 300 }
          );
          const matched = mopDoc.accounts.find((acc) => acc.company === targetCompany);
          if (matched?.default_account) {
            paymentModeAccounts[mode] = matched.default_account;
            if (mode === 'Credit Card') {
              paymentModeAccounts['Card'] = matched.default_account;
            }
          }
        } catch {
          // If mode lookup fails transiently, fallback defaults below handle it
        }
      })
    );

    return paymentModeAccounts;
  }

  /**
   * Uncached fetch path: Redis -> ERPNext Company + existing Mode of Payment records.
   */
  async fetchActiveCompanyProfileUncached(targetCompany: string): Promise<CompanyAccountingProfile> {
    const redisKey = ERPNEXT_CONFIG.redisKeys.companyProfile(targetCompany);
    const cached = await this.readCachedProfile(redisKey, targetCompany);
    if (cached) {
      return cached;
    }

    const companyDoc = await erpnext.get<ERPNextCompanyDoc>(
      `/api/resource/Company/${encodeURIComponent(targetCompany)}`,
      ERPNextCompanyDocSchema,
      { tags: [`company-${targetCompany}`], revalidate: 300 }
    );

    const paymentModeAccounts = await this.fetchPaymentModeAccounts(targetCompany);

    const abbr = companyDoc.abbr;
    const defaultReceivable =
      companyDoc.default_receivable_account || ERPNEXT_CONFIG.accounts.receivable(abbr);
    const defaultCash =
      companyDoc.default_cash_account ||
      paymentModeAccounts['Cash'] ||
      ERPNEXT_CONFIG.accounts.cash(abbr);
    const defaultBank =
      companyDoc.default_bank_account ||
      paymentModeAccounts['Bank Transfer'] ||
      paymentModeAccounts['Wire Transfer'] ||
      paymentModeAccounts['Credit Card'] ||
      ERPNEXT_CONFIG.accounts.bank(abbr);
    const defaultIncome =
      companyDoc.default_income_account || ERPNEXT_CONFIG.accounts.inClinicConsultation(abbr);
    const defaultCostCenter =
      companyDoc.cost_center || ERPNEXT_CONFIG.costCenters.clinic(abbr);
    const digitalCostCenter = ERPNEXT_CONFIG.costCenters.digital(abbr);
    const stripeClearing =
      paymentModeAccounts['Stripe'] || ERPNEXT_CONFIG.accounts.stripeClearing(abbr);

    if (!paymentModeAccounts['Cash'] && defaultCash) {
      paymentModeAccounts['Cash'] = defaultCash;
    }
    if (!paymentModeAccounts['Card'] && defaultBank) {
      paymentModeAccounts['Card'] = defaultBank;
      paymentModeAccounts['Credit Card'] = defaultBank;
    }
    if (!paymentModeAccounts['Stripe'] && stripeClearing) {
      paymentModeAccounts['Stripe'] = stripeClearing;
    }

    const profile: CompanyAccountingProfile = {
      companyName: companyDoc.name,
      abbr,
      defaultCurrency: companyDoc.default_currency || 'EGP',
      defaultCostCenter,
      digitalCostCenter,
      defaultReceivableAccount: defaultReceivable,
      defaultIncomeAccount: defaultIncome,
      defaultCashAccount: defaultCash,
      defaultBankAccount: defaultBank,
      stripeClearingAccount: stripeClearing,
      telehealthIncomeAccount: ERPNEXT_CONFIG.accounts.telehealthConsultation(abbr),
      digitalSubscriptionIncomeAccount: ERPNEXT_CONFIG.accounts.digitalSubscription(abbr),
      digitalProductIncomeAccount: ERPNEXT_CONFIG.accounts.digitalProduct(abbr),
      paymentModeAccounts,
      cachedAt: Date.now(),
    };

    await this.writeCachedProfile(redisKey, targetCompany, profile);

    return profile;
  }

  /**
   * Dynamically resolves the Income Account for a service/item code based on the company's abbreviation.
   * Decouples in-clinic physical appointments from online telehealth, subscriptions, and digital products.
   */
  resolveIncomeAccount(itemCode?: string, profile?: CompanyAccountingProfile): string {
    const abbr = profile?.abbr || 'NS';
    if (!itemCode) {
      return profile?.defaultIncomeAccount || ERPNEXT_CONFIG.accounts.inClinicConsultation(abbr);
    }

    const code = itemCode.toLowerCase();

    // 1. Online Telehealth Services
    if (
      code.includes('online') ||
      code.includes('telehealth') ||
      code.includes('video') ||
      code.includes('عن بعد')
    ) {
      return (
        profile?.telehealthIncomeAccount ||
        ERPNEXT_CONFIG.accounts.telehealthConsultation(abbr)
      );
    }

    // 2. Standalone Digital Products & Guides
    if (
      code.includes('digital') ||
      code.includes('guide') ||
      code.includes('book') ||
      code.includes('دليل') ||
      code.includes('كتيب')
    ) {
      return (
        profile?.digitalProductIncomeAccount ||
        ERPNEXT_CONFIG.accounts.digitalProduct(abbr)
      );
    }

    // 3. Digital SaaS Subscription Plans
    if (
      code.includes('saas') ||
      code.includes('starter') ||
      code.includes('vip') ||
      code.includes('intensive') ||
      code.includes('elite')
    ) {
      return (
        profile?.digitalSubscriptionIncomeAccount ||
        ERPNEXT_CONFIG.accounts.digitalSubscription(abbr)
      );
    }

    // 4. Clinic Revisits & Follow-ups
    if (code.includes('revisit') || code.includes('follow') || code.includes('اعادة')) {
      return ERPNEXT_CONFIG.accounts.revisit(abbr);
    }

    // 5. InBody & Lab Diagnostic Tests
    if (
      code.includes('inbody') ||
      code.includes('lab') ||
      code.includes('تحليل') ||
      code.includes('قياس')
    ) {
      return ERPNEXT_CONFIG.accounts.inbody(abbr);
    }

    // 6. Clinic Nutrition Package Bundles
    if (code.includes('package') || code.includes('sub') || code.includes('باقة')) {
      return ERPNEXT_CONFIG.accounts.clinicPackage(abbr);
    }

    // 7. In-Clinic Consultations & Physical Examinations
    if (
      code.includes('consult') ||
      code.includes('كشف') ||
      code.includes('استشارة') ||
      code.includes('فحص')
    ) {
      return (
        profile?.defaultIncomeAccount ||
        ERPNEXT_CONFIG.accounts.inClinicConsultation(abbr)
      );
    }

    return profile?.defaultIncomeAccount || ERPNEXT_CONFIG.accounts.inClinicConsultation(abbr);
  }

  /**
   * Dynamically resolves the Cost Center (Clinic vs Digital Platform)
   */
  resolveCostCenter(category?: 'clinic' | 'digital', profile?: CompanyAccountingProfile): string {
    const abbr = profile?.abbr || 'NS';
    if (category === 'digital') {
      return profile?.digitalCostCenter || ERPNEXT_CONFIG.costCenters.digital(abbr);
    }
    return profile?.defaultCostCenter || ERPNEXT_CONFIG.costCenters.clinic(abbr);
  }

  /**
   * Dynamically resolves the Asset Account (Cash/Bank/Clearing) for a given payment mode.
   */
  resolvePaymentAccount(paymentMode: string, profile: CompanyAccountingProfile): string {
    if (profile.paymentModeAccounts[paymentMode]) {
      return profile.paymentModeAccounts[paymentMode];
    }

    const norm = paymentMode.toLowerCase();

    // Stripe Gateway
    if (norm.includes('stripe')) {
      return profile.stripeClearingAccount || ERPNEXT_CONFIG.accounts.stripeClearing(profile.abbr);
    }

    // Cash Drawer
    if (norm.includes('cash') || norm.includes('نقد')) {
      return profile.defaultCashAccount;
    }

    // Wire Transfer / Bank
    if (norm.includes('wire') || norm.includes('تحويل') || norm.includes('bank')) {
      return (
        profile.paymentModeAccounts['Wire Transfer'] ||
        profile.paymentModeAccounts['Bank Transfer'] ||
        profile.defaultBankAccount
      );
    }

    return profile.defaultBankAccount || profile.defaultCashAccount;
  }
}

export const companyAccountingGateway = new CompanyAccountingGateway();
