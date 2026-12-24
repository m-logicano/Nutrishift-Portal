import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { z } from 'zod';

const AddressResponseSchema = z.object({
  name: z.string().optional(),
});

export const PrimaryAddressDocSchema = z.object({
  name: z.string(),
  address_title: z.string().optional().nullable(),
  address_line1: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  country: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  is_primary_address: z.union([z.number(), z.boolean()]).optional().nullable(),
});

export type PrimaryAddressDoc = z.infer<typeof PrimaryAddressDocSchema>;

const PrimaryAddressListSchema = z.array(PrimaryAddressDocSchema);
const ADDRESS_FIELDS = JSON.stringify([
  'name',
  'address_title',
  'address_line1',
  'city',
  'state',
  'country',
  'phone',
  'is_primary_address',
]);

export interface AddressLink {
  link_doctype: string;
  link_name: string;
}

export interface SyncAddressData {
  title: string;
  line1: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  phone?: string | null;
  is_primary_address?: number;
  links: AddressLink[];
}

export interface UpsertPrimaryAddressData extends SyncAddressData {
  existingAddressName?: string | null;
}

export class ERPNextAddressGateway {
  private async findByLinkedDoc(linkDoctype: 'Patient' | 'Customer', linkName: string): Promise<PrimaryAddressDoc | null> {
    const cleanName = (linkName || '').trim();
    if (!cleanName) return null;

    try {
      const filters = JSON.stringify([
        ['Dynamic Link', 'link_doctype', '=', linkDoctype],
        ['Dynamic Link', 'link_name', '=', cleanName],
      ]);
      const res = await erpnext.get<PrimaryAddressDoc[]>(
        `/api/resource/Address?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(ADDRESS_FIELDS)}&order_by=is_primary_address desc,modified desc&limit_page_length=5`,
        PrimaryAddressListSchema,
        { revalidate: 0 }
      );
      if (!res || res.length === 0) return null;
      return res.find((addr) => addr.is_primary_address === 1 || addr.is_primary_address === true) ?? res[0];
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  }

  /**
   * Finds the primary ERPNext Address linked to a Patient or Customer.
   */
  async findPrimaryAddressForEntity(params: {
    patientId?: string | null;
    customerId?: string | null;
  }): Promise<PrimaryAddressDoc | null> {
    if (params.patientId) {
      const patientAddress = await this.findByLinkedDoc('Patient', params.patientId);
      if (patientAddress) return patientAddress;
    }
    if (params.customerId) {
      return this.findByLinkedDoc('Customer', params.customerId);
    }
    return null;
  }

  /**
   * Creates or syncs an Address record linked to Patient and/or Customer in ERPNext
   */
  async syncAddressForEntity(data: SyncAddressData): Promise<void> {
    const resolvedCountry = data.country?.trim() || 'Egypt';
    const resolvedCity = data.city?.trim() || data.state?.trim() || resolvedCountry;
    try {
      await erpnext.post(
        '/api/resource/Address',
        AddressResponseSchema,
        {
          address_title: data.title,
          address_type: 'Personal',
          address_line1: data.line1 || data.city || data.state || 'Home Address',
          city: resolvedCity,
          state: data.state || undefined,
          country: resolvedCountry,
          phone: data.phone || undefined,
          is_primary_address: data.is_primary_address ?? 1,
          links: data.links,
        }
      );
    } catch (err) {
      console.warn('[ERPNextAddressGateway] Address creation notice:', err);
    }
  }

  /**
   * Idempotently updates an existing primary Address (or creates one if absent) — fails loud on ERPNext errors.
   */
  async upsertPrimaryAddress(data: UpsertPrimaryAddressData): Promise<string> {
    const resolvedCountry = data.country?.trim() || 'Egypt';
    const resolvedCity = data.city?.trim() || data.state?.trim() || resolvedCountry;
    const payload = {
      address_title: data.title,
      address_type: 'Personal',
      address_line1: data.line1.trim() || data.city?.trim() || data.state?.trim() || 'Home Address',
      city: resolvedCity,
      state: data.state?.trim() || '',
      country: resolvedCountry,
      phone: data.phone?.trim() || '',
      is_primary_address: data.is_primary_address ?? 1,
      links: data.links,
    };

    const existingName = data.existingAddressName?.trim();
    if (existingName) {
      const updated = await erpnext.put<{ name?: string }>(
        `/api/resource/Address/${encodeURIComponent(existingName)}`,
        AddressResponseSchema,
        payload
      );
      return updated.name || existingName;
    }

    const created = await erpnext.post<{ name?: string }>(
      '/api/resource/Address',
      AddressResponseSchema,
      payload
    );
    return created.name || data.title;
  }
}
