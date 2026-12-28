import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { requireStaff } from '@/lib/auth/guards';
import { erpnext } from '@/lib/erpnext/client';

const CustomerRowSchema = z.object({
  name: z.string(),
  customer_name: z.string().optional().nullable(),
  email_id: z.string().optional().nullable(),
  mobile_no: z.string().optional().nullable(),
  disabled: z.union([z.number(), z.boolean()]).optional().nullable(),
});

const PatientCustomerRefSchema = z.object({
  customer: z.string().optional().nullable(),
});

export interface OrphanLeadSearchItem {
  readonly customerId: string;
  readonly customerName: string;
  readonly email: string | null;
  readonly mobile: string | null;
}

/**
 * HTTP GET Route Handler returning unlinked Customer leads (Customers with 0 attached Patients)
 * matching a search query (name, email, phone, or Customer ID) for Scenario A account merging.
 */
export async function GET(request: NextRequest) {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') || '').trim().toLowerCase();

    const custParams = new URLSearchParams({
      fields: JSON.stringify(['name', 'customer_name', 'email_id', 'mobile_no', 'disabled']),
      filters: JSON.stringify([['disabled', '=', 0]]),
      limit_page_length: '200',
      order_by: 'creation desc',
    });
    const patParams = new URLSearchParams({
      fields: JSON.stringify(['customer']),
      limit_page_length: '500',
    });

    const [customers, patientRefs] = await Promise.all([
      erpnext.get<Array<z.infer<typeof CustomerRowSchema>>>(
        `/api/resource/Customer?${custParams.toString()}`,
        z.array(CustomerRowSchema),
        { revalidate: 0 }
      ),
      erpnext.get<Array<z.infer<typeof PatientCustomerRefSchema>>>(
        `/api/resource/Patient?${patParams.toString()}`,
        z.array(PatientCustomerRefSchema),
        { revalidate: 0 }
      ),
    ]);

    const linkedCustomers = new Set(
      (patientRefs || [])
        .map((p) => (p.customer || '').trim())
        .filter(Boolean)
    );

    const orphanLeads: OrphanLeadSearchItem[] = (customers || [])
      .filter((c) => !linkedCustomers.has(c.name))
      .filter((c) => {
        if (!query) return true;
        return [c.name, c.customer_name, c.email_id, c.mobile_no].some((val) =>
          (val || '').toLowerCase().includes(query)
        );
      })
      .slice(0, 25)
      .map((c) => ({
        customerId: c.name,
        customerName: c.customer_name?.trim() || c.name,
        email: c.email_id?.trim().toLowerCase() || null,
        mobile: c.mobile_no?.trim() || null,
      }));

    return NextResponse.json({ leads: orphanLeads }, { status: 200 });
  } catch (err: unknown) {
    console.error('[GET /api/admin/patients/leads-search] Error:', err);
    return NextResponse.json({ error: 'Failed to search portal leads' }, { status: 500 });
  }
}
