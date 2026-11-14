import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';

const AddressResponseSchema = z.object({
  name: z.string().optional(),
});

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

export class ERPNextAddressGateway {
  /**
   * Creates or syncs an Address record linked to Patient and/or Customer in ERPNext
   */
  async syncAddressForEntity(data: SyncAddressData): Promise<void> {
    try {
      await erpnext.post(
        '/api/resource/Address',
        AddressResponseSchema,
        {
          address_title: data.title,
          address_type: 'Personal',
          address_line1: data.line1 || 'Home Address',
          city: data.city || undefined,
          state: data.state || undefined,
          country: data.country || 'Egypt',
          phone: data.phone || undefined,
          is_primary_address: data.is_primary_address ?? 1,
          links: data.links,
        }
      );
    } catch (err) {
      console.warn('[ERPNextAddressGateway] Address creation notice:', err);
    }
  }
}
