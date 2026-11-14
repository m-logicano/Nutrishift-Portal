import { z } from 'zod';

/**
 * Live ERPNext Company Doc Schema from REST API
 */
export const ERPNextCompanyDocSchema = z.object({
  name: z.string(),
  abbr: z.string(),
  default_currency: z.string().default('EGP'),
  cost_center: z.string().optional().nullable(),
  default_receivable_account: z.string().optional().nullable(),
  default_income_account: z.string().optional().nullable(),
  default_cash_account: z.string().optional().nullable(),
  default_bank_account: z.string().optional().nullable(),
  default_deferred_revenue_account: z.string().optional().nullable(),
});

export type ERPNextCompanyDoc = z.infer<typeof ERPNextCompanyDocSchema>;

/**
 * Resolved Company Accounting Profile Schema cached in Redis
 */
export const CompanyAccountingProfileSchema = z.object({
  companyName: z.string().min(1),
  abbr: z.string().min(1),
  defaultCurrency: z.string().min(3).default('EGP'),
  defaultCostCenter: z.string().default('Physical Clinic Operations - NS'),
  digitalCostCenter: z.string().default('Global Digital Platform - NS'),
  defaultReceivableAccount: z.string().default('1310 - Debtors - NS'),
  defaultIncomeAccount: z.string().default('4115 - In-Clinic Consultation Fees - NS'),
  defaultCashAccount: z.string().default('1110 - Cash - NS'),
  defaultBankAccount: z.string().default('1210 - Banque Misr Operating Account - NS'),
  stripeClearingAccount: z.string().default('1250 - Stripe Clearing Account - NS'),
  telehealthIncomeAccount: z.string().default('4160 - Online & Telehealth Consultation Fees - NS'),
  digitalSubscriptionIncomeAccount: z.string().default('4170 - Digital SaaS Subscription Revenue - NS'),
  digitalProductIncomeAccount: z.string().default('4180 - Digital Products & Educational Guides - NS'),
  paymentModeAccounts: z.record(z.string(), z.string()).default({}),
  cachedAt: z.number().default(() => Date.now()),
});

export type CompanyAccountingProfile = z.infer<typeof CompanyAccountingProfileSchema>;
