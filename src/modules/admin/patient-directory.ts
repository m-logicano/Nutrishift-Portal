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
    'creation',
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
    patients = [];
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
      return [];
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
    return [];
  }
}
