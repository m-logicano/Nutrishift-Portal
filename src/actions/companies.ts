'use server';

import { z } from 'zod';
import { ALL_SYSTEM_COMPANIES } from '@/config/companies';
import type {
  CompanyDefinition,
  CompanyFilterOptions,
} from '@/config/companies/types';
import { CompanyDefinitionSchema } from '@/lib/companies/schemas';
import { filterCompanies } from '@/lib/companies/company-normalizer';
import { erpnext } from '@/lib/erpnext/client';
import { CustomerDocSchema, type CustomerDoc } from '@/lib/erpnext/types';

// In-memory tenant store for server-side custom companies
let serverCustomCompanies: CompanyDefinition[] = [];

/**
 * Retrieves all companies (presets + custom) with optional filtering
 */
export async function getCompaniesAction(
  filter?: CompanyFilterOptions
): Promise<CompanyDefinition[]> {
  try {
    const combined = [...serverCustomCompanies, ...ALL_SYSTEM_COMPANIES];
    return filterCompanies(combined, '', filter);
  } catch (err: unknown) {
    console.error('[Companies Action] getCompaniesAction error:', err);
    return ALL_SYSTEM_COMPANIES;
  }
}

/**
 * Creates or updates a company definition (including branches)
 */
export async function saveCompanyAction(
  payload: unknown
): Promise<{ success: boolean; company?: CompanyDefinition; error?: string }> {
  try {
    // 1. Boundary validation
    const parsed = CompanyDefinitionSchema.safeParse(payload);
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map((i) => i.message).join(', ');
      return { success: false, error: errorMsg };
    }

    const data = parsed.data;
    const now = new Date().toISOString();

    const companyToSave: CompanyDefinition = {
      ...data,
      displayName: data.displayName || data.nameAr,
      isCustom: true,
      updatedAt: now,
      createdAt: data.createdAt || now,
    };

    // 2. Persist in server memory list
    const existingIndex = serverCustomCompanies.findIndex((c) => c.id === companyToSave.id);
    if (existingIndex >= 0) {
      serverCustomCompanies[existingIndex] = companyToSave;
    } else {
      serverCustomCompanies = [companyToSave, ...serverCustomCompanies];
    }

    // 3. Non-destructive sync to ERPNext Customer (Corporate)
    try {
      const customerName = companyToSave.nameAr;
      const existingCustomer = await erpnext.get<Array<{ name: string }>>(
        `/api/resource/Customer?filters=[["customer_name","=","${encodeURIComponent(customerName)}"]]&fields=["name"]`,
        z.array(z.object({ name: z.string() }))
      );

      if (!existingCustomer || existingCustomer.length === 0) {
        await erpnext.post<CustomerDoc>(
          '/api/resource/Customer',
          CustomerDocSchema,
          {
            customer_name: customerName,
            customer_type: 'Company',
            customer_group: 'Corporate',
            territory: companyToSave.country === 'SA' ? 'Saudi Arabia' : 'Egypt',
          }
        );
      }
    } catch (syncErr) {
      // Non-blocking for ERPNext network / auth issues
      console.warn('[Companies Action] ERPNext Customer corporate sync notice:', syncErr);
    }

    return { success: true, company: companyToSave };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save company';
    return { success: false, error: message };
  }
}

/**
 * Deactivates or removes a custom company
 */
export async function deleteCompanyAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const existingIndex = serverCustomCompanies.findIndex((c) => c.id === id);
    if (existingIndex >= 0) {
      serverCustomCompanies.splice(existingIndex, 1);
      return { success: true };
    }
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete company';
    return { success: false, error: message };
  }
}
