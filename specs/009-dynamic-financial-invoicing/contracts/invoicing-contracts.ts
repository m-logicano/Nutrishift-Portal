import { z } from 'zod';

/**
 * Company Accounting Profile Contract
 */
export const CompanyAccountingProfileSchema = z.object({
  companyName: z.string().min(1, 'Company name is required'),
  abbr: z.string().min(1, 'Company abbreviation is required'),
  defaultCurrency: z.string().min(3).default('EGP'),
  defaultCostCenter: z.string().optional(),
  defaultReceivableAccount: z.string().optional(),
  defaultIncomeAccount: z.string().optional(),
  defaultCashAccount: z.string().optional(),
  defaultBankAccount: z.string().optional(),
  paymentModeAccounts: z.record(z.string(), z.string()).default({}),
  cachedAt: z.number().default(() => Date.now()),
});

export type CompanyAccountingProfile = z.infer<typeof CompanyAccountingProfileSchema>;

/**
 * Interface contract for Company Accounting Profile Gateway
 */
export interface ICompanyAccountingGateway {
  getActiveCompanyProfile(companyName?: string): Promise<CompanyAccountingProfile>;
  resolveIncomeAccount(itemCode?: string, profile?: CompanyAccountingProfile): Promise<string>;
  resolvePaymentAccount(paymentMode: string, profile?: CompanyAccountingProfile): Promise<string>;
}

/**
 * Invoice Creation Result Contract
 */
export const AppointmentInvoiceResultSchema = z.object({
  success: z.boolean(),
  salesInvoiceName: z.string().optional(),
  paymentEntryName: z.string().optional(),
  error: z.string().optional(),
});

export type AppointmentInvoiceResult = z.infer<typeof AppointmentInvoiceResultSchema>;

/**
 * Retroactive Appointment Invoicing Input Contract
 */
export const InvoiceUnbilledAppointmentInputSchema = z.object({
  appointmentId: z.string().min(1, 'Appointment ID is required'),
});

export type InvoiceUnbilledAppointmentInput = z.infer<typeof InvoiceUnbilledAppointmentInputSchema>;
