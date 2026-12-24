import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { PatientDocSchema, type PatientDoc } from '@/lib/erpnext/types';

export interface PatientDirectoryFilters {
  search?: string;
  status?: string;
  tier?: string;
  page?: number;
  pageSize?: number;
}

export interface PatientDirectoryResult {
  patients: PatientDoc[];
  total: number;
  page: number;
  pageSize: number;
}

const PatientListSchema = z.array(PatientDocSchema);

/**
 * Lists patients with filtering and pagination.
 */
export async function listPatients(
  filters: PatientDirectoryFilters = {}
): Promise<PatientDirectoryResult> {
  const page = Math.max(0, filters.page ?? 0);
  const pageSize = Math.max(1, Math.min(100, filters.pageSize ?? 20));
  const limitStart = page * pageSize;

  const queryFilters: (string | number)[][] = [];

  if (filters.status && filters.status !== 'all') {
    queryFilters.push(['status', '=', filters.status]);
  }

  if (filters.tier && filters.tier !== 'all') {
    queryFilters.push(['custom_subscription_tier', '=', filters.tier]);
  }

  const fields = JSON.stringify([
    'name',
    'patient_name',
    'email',
    'mobile',
    'customer',
    'sex',
    'dob',
    'blood_group',
    'country',
    'status',
    'custom_subscription_tier',
    'creation',
    'modified',
  ]);

  let endpoint = `/api/resource/Patient?fields=${encodeURIComponent(fields)}&order_by=creation%20desc&limit_page_length=${pageSize}&limit_start=${limitStart}`;

  if (queryFilters.length > 0) {
    endpoint += `&filters=${encodeURIComponent(JSON.stringify(queryFilters))}`;
  }

  // If search query is provided, use or_filters
  const search = filters.search?.trim();
  if (search) {
    const orFilters = [
      ['patient_name', 'like', `%${search}%`],
      ['email', 'like', `%${search}%`],
      ['mobile', 'like', `%${search}%`],
      ['name', 'like', `%${search}%`],
    ];
    endpoint += `&or_filters=${encodeURIComponent(JSON.stringify(orFilters))}`;
  }

  let patients: PatientDoc[] = [];
  try {
    const res = await erpnext.get<PatientDoc[]>(endpoint, PatientListSchema, {
      revalidate: 30,
      tags: ['doctype-patient'],
    });
    patients = res || [];
  } catch (err) {
    console.error('[Patient Directory] Error fetching patient list:', err);
    throw err;
  }

  // Count total patients
  let total = 0;
  try {
    let countEndpoint = `/api/method/frappe.client.get_count?doctype=Patient`;
    if (queryFilters.length > 0) {
      countEndpoint += `&filters=${encodeURIComponent(JSON.stringify(queryFilters))}`;
    }
    const countRes = await erpnext.get<number>(countEndpoint, z.number(), {
      revalidate: 60,
      tags: ['doctype-patient-count'],
    });
    total = countRes;
  } catch {
    // If get_count fails or search is active, approximate total from patients length
    total = search
      ? patients.length >= pageSize
        ? (page + 2) * pageSize
        : page * pageSize + patients.length
      : patients.length;
  }

  return {
    patients,
    total: Math.max(total, page * pageSize + patients.length),
    page,
    pageSize,
  };
}

/**
 * Quick search for patients by name, email, phone, or ID.
 * Returns up to `limit` matches (default: 8).
 */
export async function searchPatients(
  query: string,
  limit: number = 8
): Promise<PatientDoc[]> {
  const cleanQ = query.trim();
  const fields = JSON.stringify([
    'name',
    'patient_name',
    'email',
    'mobile',
    'custom_family_role',
    'status',
    'creation',
  ]);

  if (!cleanQ) {
    const endpoint = `/api/resource/Patient?fields=${encodeURIComponent(
      fields
    )}&order_by=creation%20desc&limit_page_length=${limit}`;

    try {
      const res = await erpnext.get<PatientDoc[]>(endpoint, PatientListSchema, {
        revalidate: 15,
        tags: ['doctype-patient'],
      });
      return res || [];
    } catch (err) {
      console.error('[Patient Directory] Error fetching recent patients:', err);
      throw err;
    }
  }

  const orFilters = [
    ['patient_name', 'like', `%${cleanQ}%`],
    ['email', 'like', `%${cleanQ}%`],
    ['mobile', 'like', `%${cleanQ}%`],
    ['name', 'like', `%${cleanQ}%`],
  ];

  const endpoint = `/api/resource/Patient?fields=${encodeURIComponent(
    fields
  )}&or_filters=${encodeURIComponent(JSON.stringify(orFilters))}&order_by=creation desc&limit_page_length=${limit}`;

  try {
    const res = await erpnext.get<PatientDoc[]>(endpoint, PatientListSchema, {
      revalidate: 15,
      tags: ['doctype-patient'],
    });
    return res || [];
  } catch (err) {
    console.error(`[Patient Directory] Error searching patients for query "${cleanQ}":`, err);
    throw err;
  }
}

export interface FamilyAccountSearchResult {
  patientId: string;
  patientName: string;
  customerId: string;
  mobile: string | null;
  email: string | null;
  familyRole?: string | null;
  familyMembersCount: number;
}

/**
 * Searches primary patient accounts with their linked Customer ID for family linking.
 */
export async function searchFamilyAccounts(
  query: string,
  limit: number = 8
): Promise<FamilyAccountSearchResult[]> {
  const cleanQ = query.trim();
  const fields = JSON.stringify([
    'name',
    'patient_name',
    'email',
    'mobile',
    'customer',
    'custom_family_role',
    'custom_primary_patient',
    'status',
    'creation',
  ]);

  let endpoint: string;
  if (!cleanQ) {
    endpoint = `/api/resource/Patient?fields=${encodeURIComponent(
      fields
    )}&order_by=creation%20desc&limit_page_length=${limit * 2}`;
  } else {
    const orFilters = [
      ['patient_name', 'like', `%${cleanQ}%`],
      ['email', 'like', `%${cleanQ}%`],
      ['mobile', 'like', `%${cleanQ}%`],
      ['name', 'like', `%${cleanQ}%`],
      ['customer', 'like', `%${cleanQ}%`],
    ];
    endpoint = `/api/resource/Patient?fields=${encodeURIComponent(
      fields
    )}&or_filters=${encodeURIComponent(JSON.stringify(orFilters))}&order_by=creation%20desc&limit_page_length=${limit * 2}`;
  }

  try {
    const res = await erpnext.get<PatientDoc[]>(endpoint, PatientListSchema, {
      revalidate: 15,
      tags: ['doctype-patient'],
    });

    const validPatients = (res || []).filter((p) => p.customer && p.customer.trim().length > 0).slice(0, limit);
    if (validPatients.length === 0) return [];

    const customerIds = [...new Set(validPatients.map((p) => p.customer).filter(Boolean))] as string[];
    const countsMap = new Map<string, number>();

    if (customerIds.length > 0) {
      try {
        const countFields = JSON.stringify(['name', 'customer']);
        const countEndpoint = `/api/resource/Patient?fields=${encodeURIComponent(
          countFields
        )}&filters=${encodeURIComponent(JSON.stringify([['customer', 'in', customerIds]]))}&limit_page_length=100`;

        const allFamily = await erpnext.get<Array<{ name: string; customer: string }>>(
          countEndpoint,
          z.array(z.object({ name: z.string(), customer: z.string() })),
          { revalidate: 15, tags: ['doctype-patient'] }
        );

        if (allFamily) {
          for (const m of allFamily) {
            countsMap.set(m.customer, (countsMap.get(m.customer) || 0) + 1);
          }
        }
      } catch (countErr) {
        console.error('[searchFamilyAccounts] Error counting family members:', countErr);
        throw countErr;
      }
    }

    return validPatients.map((p) => ({
      patientId: p.name,
      patientName: p.patient_name || p.name,
      customerId: p.customer as string,
      mobile: p.mobile || null,
      email: p.email || null,
      familyRole: p.custom_family_role || null,
      familyMembersCount: countsMap.get(p.customer as string) ?? 1,
    }));
  } catch (err) {
    console.error(`[Patient Directory] Error searching family accounts:`, err);
    throw err;
  }
}
