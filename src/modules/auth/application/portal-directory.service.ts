import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { STAFF_DIRECTORY_CONFIG } from '@/config/staff-management';
import type { PortalUserItem } from '../domain/portal-directory.types';
import { erpnextUserAdminGateway } from '../infrastructure/erpnext-user-admin.gateway';

const PortalCustomerSummarySchema = z.object({
  name: z.string(),
  customer_name: z.string().optional().nullable(),
  email_id: z.string().optional().nullable(),
  mobile_no: z.string().optional().nullable(),
});

const PortalPatientSummarySchema = z.object({
  name: z.string(),
  patient_name: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  mobile: z.string().optional().nullable(),
  customer: z.string().optional().nullable(),
});

type PortalCustomerSummary = z.infer<typeof PortalCustomerSummarySchema>;
type PortalPatientSummary = z.infer<typeof PortalPatientSummarySchema>;

async function fetchPortalCustomers(): Promise<PortalCustomerSummary[]> {
  const params = new URLSearchParams({
    fields: JSON.stringify(['name', 'customer_name', 'email_id', 'mobile_no']),
    limit_page_length: String(STAFF_DIRECTORY_CONFIG.portalCustomerPatientLimit),
  });
  return erpnext.get<PortalCustomerSummary[]>(
    `/api/resource/Customer?${params.toString()}`,
    z.array(PortalCustomerSummarySchema),
    { revalidate: 0 }
  );
}

async function fetchPortalPatients(): Promise<PortalPatientSummary[]> {
  const params = new URLSearchParams({
    fields: JSON.stringify(['name', 'patient_name', 'email', 'mobile', 'customer']),
    limit_page_length: String(STAFF_DIRECTORY_CONFIG.portalCustomerPatientLimit),
  });
  return erpnext.get<PortalPatientSummary[]>(
    `/api/resource/Patient?${params.toString()}`,
    z.array(PortalPatientSummarySchema),
    { revalidate: 0 }
  );
}

/**
 * Pure server query listing portal Website Users (and any leaked Customer-only System Users)
 * joined with ERPNext Customer and Patient records so admins can distinguish Leads vs Patients.
 * Fails loud on ERPNext errors.
 */
export async function listPortalUsersDirectory(): Promise<PortalUserItem[]> {
  const [users, customers, patients] = await Promise.all([
    erpnextUserAdminGateway.listWebsiteAndPortalUsers(),
    fetchPortalCustomers(),
    fetchPortalPatients(),
  ]);

  const customerByEmail = new Map<string, PortalCustomerSummary>();
  const customerById = new Map<string, PortalCustomerSummary>();
  for (const cust of customers) {
    customerById.set(cust.name, cust);
    const emailLower = (cust.email_id || '').trim().toLowerCase();
    if (emailLower && !customerByEmail.has(emailLower)) {
      customerByEmail.set(emailLower, cust);
    }
  }

  const patientByEmail = new Map<string, PortalPatientSummary>();
  const patientByCustomer = new Map<string, PortalPatientSummary>();
  for (const pat of patients) {
    const emailLower = (pat.email || '').trim().toLowerCase();
    if (emailLower && !patientByEmail.has(emailLower)) {
      patientByEmail.set(emailLower, pat);
    }
    if (pat.customer && !patientByCustomer.has(pat.customer)) {
      patientByCustomer.set(pat.customer, pat);
    }
  }

  return users.map((user) => {
    const emailLower = user.email.trim().toLowerCase();
    const directCustomer = customerByEmail.get(emailLower);
    const directPatient =
      patientByEmail.get(emailLower) ??
      (directCustomer ? patientByCustomer.get(directCustomer.name) : undefined);

    const linkedCustomer =
      directCustomer ??
      (directPatient?.customer ? customerById.get(directPatient.customer) : undefined);

    return {
      userId: emailLower,
      email: emailLower,
      frappeUserName: user.name,
      fullName:
        directPatient?.patient_name?.trim() ||
        linkedCustomer?.customer_name?.trim() ||
        user.fullName ||
        emailLower,
      mobile: directPatient?.mobile?.trim() || linkedCustomer?.mobile_no?.trim() || null,
      active: user.enabled,
      userType: user.userType,
      misclassifiedSystemUser: user.userType !== STAFF_DIRECTORY_CONFIG.websiteUserType,
      stage: directPatient ? 'patient' : 'lead',
      patientId: directPatient?.name || null,
      patientName: directPatient?.patient_name?.trim() || null,
      customerId: linkedCustomer?.name || null,
      customerName: linkedCustomer?.customer_name?.trim() || null,
    };
  });
}
