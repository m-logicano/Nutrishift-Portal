import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import { CustomerDoc, CustomerDocSchema } from '@/lib/erpnext/types';
import { z } from 'zod';

const CustomerListSchema = z.array(CustomerDocSchema);

export class ERPNextCustomerGateway {
  /**
   * Fetch Customer record directly by ERPNext Customer docname.
   */
  async getCustomerById(
    customerId: string,
    options: { skipCache?: boolean } = {}
  ): Promise<CustomerDoc | null> {
    const cleanId = (customerId || '').trim();
    if (!cleanId) return null;

    try {
      const fetchOpts = options.skipCache
        ? { revalidate: 0 }
        : { tags: [`customer-id-${cleanId}`], revalidate: 60 };
      return await erpnext.get<CustomerDoc>(
        `/api/resource/Customer/${encodeURIComponent(cleanId)}`,
        CustomerDocSchema,
        fetchOpts
      );
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  }
  /**
   * Search Customer by email or phone
   */
  async findCustomerByIdentifier(
    identifier: string,
    options: { skipCache?: boolean } = {}
  ): Promise<CustomerDoc | null> {
    const cleanId = (identifier || '').trim();
    if (!cleanId) return null;

    const isEmail = cleanId.includes('@');
    const fetchOpts = options.skipCache
      ? { revalidate: 0 }
      : { tags: [`customer-${cleanId}`], revalidate: 60 };

    if (isEmail) {
      const custRes = await erpnext.get<CustomerDoc[]>(
        `/api/resource/Customer?filters=[["email_id","=","${encodeURIComponent(cleanId.toLowerCase())}"]]&fields=["name","customer_name","email_id","mobile_no","customer_group","disabled","creation"]`,
        CustomerListSchema,
        fetchOpts
      );
      return custRes && custRes.length > 0 ? custRes[0] : null;
    }

    const searchDigits = cleanId.replace(/[^0-9]/g, '');
    const phoneOpts = options.skipCache
      ? { revalidate: 0 }
      : { tags: [`customer-phone-${searchDigits}`], revalidate: 60 };
    const custRes = await erpnext.get<CustomerDoc[]>(
      `/api/resource/Customer?filters=[["mobile_no","like","%${encodeURIComponent(searchDigits)}%"]]&fields=["name","customer_name","email_id","mobile_no","customer_group","disabled","creation"]`,
      CustomerListSchema,
      phoneOpts
    );
    return custRes && custRes.length > 0 ? custRes[0] : null;
  }

  /**
   * Create a new Customer record in ERPNext
   */
  async createCustomer(data: {
    customer_name: string;
    email_id: string;
    mobile_no?: string;
    territory?: string;
  }): Promise<CustomerDoc> {
    return erpnext.post<CustomerDoc>(
      '/api/resource/Customer',
      CustomerDocSchema,
      {
        customer_name: data.customer_name,
        customer_type: 'Individual',
        customer_group: 'Commercial',
        territory: data.territory || 'All Territories',
        email_id: data.email_id.trim().toLowerCase(),
        mobile_no: data.mobile_no || undefined,
      }
    );
  }

  /**
   * Update mobile number for an existing Customer
   */
  async updateCustomerPhone(customerName: string, phone: string): Promise<CustomerDoc> {
    return erpnext.put<CustomerDoc>(
      `/api/resource/Customer/${encodeURIComponent(customerName)}`,
      CustomerDocSchema,
      { mobile_no: phone }
    );
  }

  /**
   * Updates billing/portal email on an existing Customer record.
   */
  async updateCustomerEmail(customerName: string, email: string): Promise<CustomerDoc> {
    const cleanName = (customerName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      throw new Error('[ERPNextCustomerGateway] customerName and email are required');
    }

    return erpnext.put<CustomerDoc>(
      `/api/resource/Customer/${encodeURIComponent(cleanName)}`,
      CustomerDocSchema,
      { email_id: cleanEmail }
    );
  }

  /**
   * Update self-service profile fields on an existing Customer record.
   */
  async updateCustomerProfile(input: {
    customerId: string;
    customerName: string;
    mobileNo: string;
    territory: string;
  }): Promise<CustomerDoc> {
    const cleanId = (input.customerId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextCustomerGateway] customerId is required to update customer profile');
    }

    return erpnext.put<CustomerDoc>(
      `/api/resource/Customer/${encodeURIComponent(cleanId)}`,
      CustomerDocSchema,
      {
        customer_name: input.customerName.trim(),
        mobile_no: input.mobileNo.trim(),
        territory: input.territory.trim(),
      }
    );
  }

  /**
   * Enables or disables an ERPNext Customer billing record (`disabled = 1 | 0`).
   */
  async setCustomerDisabled(customerId: string, disabled: boolean): Promise<CustomerDoc> {
    const cleanId = (customerId || '').trim();
    if (!cleanId) {
      throw new Error('[ERPNextCustomerGateway] customerId is required to update disabled state');
    }

    return erpnext.put<CustomerDoc>(
      `/api/resource/Customer/${encodeURIComponent(cleanId)}`,
      CustomerDocSchema,
      { disabled: disabled ? 1 : 0 }
    );
  }
}
