import 'server-only';
import { z } from 'zod';
import { erpnext, ERPNextApiError } from './client';
import { AUTH_CONFIG, resolveCustomerTerritory } from '@/config/auth';
import { STAFF_DIRECTORY_CONFIG } from '@/config/staff-management';
import { erpnextUserAdminGateway } from '@/modules/auth/infrastructure/erpnext-user-admin.gateway';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { type DocumentCategory } from '@/config/storage';
import { AuthCopyLocale, getAuthCopy, mapFrappeAuthError } from '@/copy/auth';
import {
  PatientDoc,
  PatientDocSchema,
  AppointmentDoc,
  AppointmentDocSchema,
  VitalSignsDoc,
  VitalSignsDocSchema,
  ClinicalFile,
  SalesInvoiceDoc,
  SalesInvoiceDocSchema,
  CustomerDoc,
  CustomerDocSchema,
  StoreProductItem,
  StoreProductItemSchema,
  PublicStoreProduct,
  PublicStoreProductSchema,
  PurchasedDigitalProduct,
  PurchasedDigitalProductSchema,
  PortalCarePackage,
  PortalCarePackageSchema,
  ERPNextItemPageContentPricingSchema,
  ERPNextItemPageContentPricing,
  DurationPriceBreakdown,
} from './types';
import {
  ORDERED_CARE_PACKAGE_ITEM_CODES,
  CARE_PACKAGE_DURATIONS,
  SUPPORTED_CARE_CURRENCIES,
  CARE_CACHE_CONFIG,
  formatCareCurrency,
  generateCareWhatsAppUrl,
  type SupportedCareCurrency,
} from '@/config/care-pricing';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import { UserRole } from '@/lib/auth/types';
import { ensurePatientInsurancePolicy } from './insurance';
import { formatClinicDateTime, getClinicToday } from '@/lib/timezone';
import { assertAppointmentSchemaError } from './appointment-schema-guard';

/**
 * Normalizes a phone number for ERPNext search (strips +, spaces, leading country code)
 */
export function normalizePhoneForSearch(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/[^0-9]/g, '');
  // If starts with 20 (Egypt) or 966 (KSA) or 971 (UAE), also return local portion
  if (digits.startsWith('20') && digits.length > 10) return digits.slice(2);
  if (digits.startsWith('0020') && digits.length > 12) return digits.slice(4);
  if (digits.startsWith('966') && digits.length > 10) return digits.slice(3);
  if (digits.startsWith('971') && digits.length > 10) return digits.slice(3);
  if (digits.startsWith('0')) return digits.slice(1);
  return digits;
}

const CUSTOMER_LOOKUP_FIELDS = JSON.stringify([
  'name',
  'customer_name',
  'email_id',
  'mobile_no',
  'customer_group',
  'disabled',
  'creation',
]);

const PATIENT_LOOKUP_FIELDS = JSON.stringify([
  'name',
  'patient_name',
  'customer',
  'mobile',
  'email',
  'status',
  'country',
  'blood_group',
  'sex',
  'custom_subscription_tier',
  'custom_family_role',
  'custom_primary_patient',
  'creation',
]);

const PRIMARY_FAMILY_ROLE = 'Primary Account Holder';
const CUSTOMER_LIST_SCHEMA = z.array(CustomerDocSchema);
const PATIENT_LIST_SCHEMA = z.array(PatientDocSchema);

function buildLookupCacheOpt(tag: string, skipCache?: boolean) {
  return skipCache ? { revalidate: 0 } : { tags: [tag], revalidate: 60 };
}

function pickPrimaryPatient(patients: PatientDoc[], emailLower?: string): PatientDoc | null {
  if (!Array.isArray(patients) || patients.length === 0) return null;
  if (emailLower) {
    const emailMatch = patients.find((p) => (p.email || '').trim().toLowerCase() === emailLower);
    if (emailMatch) return emailMatch;
  }
  const activePatients = patients.filter(
    (p) => (p.status || 'Active').trim().toLowerCase() !== 'disabled'
  );
  const pool = activePatients.length > 0 ? activePatients : patients;
  return pool.find((p) => p.custom_family_role === PRIMARY_FAMILY_ROLE) ?? pool[0];
}

async function fetchLinkedCustomerById(
  customerId: string,
  skipCache?: boolean
): Promise<CustomerDoc | null> {
  try {
    return await erpnext.get<CustomerDoc>(
      `/api/resource/Customer/${encodeURIComponent(customerId)}`,
      CustomerDocSchema,
      buildLookupCacheOpt(`customer-id-${customerId}`, skipCache)
    );
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

function buildErpNextQueryUrl(
  resource: 'Customer' | 'Patient',
  filters: unknown[][],
  fields: string,
  orderByCreationAsc = false
): string {
  const params = new URLSearchParams({
    filters: JSON.stringify(filters),
    fields,
  });
  return orderByCreationAsc
    ? `/api/resource/${resource}?${params.toString()}&order_by=creation%20asc`
    : `/api/resource/${resource}?${params.toString()}`;
}

function pickActiveCustomer(customers: CustomerDoc[] | null | undefined): CustomerDoc | null {
  if (!Array.isArray(customers) || customers.length === 0) return null;
  const active = customers.find((c) => c.disabled !== 1 && c.disabled !== true);
  return active ?? customers[0] ?? null;
}

async function resolveByEmail(
  emailLower: string,
  skipCache?: boolean
): Promise<{ customer: CustomerDoc | null; patient: PatientDoc | null }> {
  const custRes = await erpnext.get<CustomerDoc[]>(
    buildErpNextQueryUrl('Customer', [['email_id', '=', emailLower]], CUSTOMER_LOOKUP_FIELDS),
    CUSTOMER_LIST_SCHEMA,
    buildLookupCacheOpt(`customer-${emailLower}`, skipCache)
  );
  const directCustomer = pickActiveCustomer(custRes);
  if (directCustomer) {
    return { customer: directCustomer, patient: null };
  }

  // Secondary lookup: support patients (including family dependents) whose Patient.email differs from Customer.email_id
  const patRes = await erpnext.get<PatientDoc[]>(
    buildErpNextQueryUrl('Patient', [['email', '=', emailLower]], PATIENT_LOOKUP_FIELDS, true),
    PATIENT_LIST_SCHEMA,
    buildLookupCacheOpt(`patient-email-${emailLower}`, skipCache)
  );
  const directPatient = pickPrimaryPatient(patRes || [], emailLower);
  if (!directPatient?.customer) {
    return { customer: null, patient: directPatient };
  }

  const linkedCustomer = await fetchLinkedCustomerById(directPatient.customer, skipCache);
  return { customer: linkedCustomer, patient: directPatient };
}

async function resolveByPhone(
  cleanId: string,
  skipCache?: boolean
): Promise<{ customer: CustomerDoc | null; patient: PatientDoc | null }> {
  const searchDigits = normalizePhoneForSearch(cleanId);
  if (!searchDigits) return { customer: null, patient: null };

  const custRes = await erpnext.get<CustomerDoc[]>(
    buildErpNextQueryUrl('Customer', [['mobile_no', 'like', `%${searchDigits}%`]], CUSTOMER_LOOKUP_FIELDS),
    CUSTOMER_LIST_SCHEMA,
    buildLookupCacheOpt(`customer-phone-${searchDigits}`, skipCache)
  );
  const activeCustomer = pickActiveCustomer(custRes);
  if (activeCustomer) return { customer: activeCustomer, patient: null };

  const patRes = await erpnext.get<PatientDoc[]>(
    buildErpNextQueryUrl('Patient', [['mobile', 'like', `%${searchDigits}%`]], PATIENT_LOOKUP_FIELDS, true),
    PATIENT_LIST_SCHEMA,
    buildLookupCacheOpt(`patient-phone-${searchDigits}`, skipCache)
  );
  const directPatient = pickPrimaryPatient(patRes || []);
  if (!directPatient?.customer) {
    return { customer: null, patient: directPatient };
  }

  const linkedCustomer = await fetchLinkedCustomerById(directPatient.customer, skipCache);
  return { customer: linkedCustomer, patient: directPatient };
}

/**
 * Resolves Patient and Customer by either Email OR Phone number
 */
export async function resolvePatientByIdentifier(
  identifier: string,
  options: { skipCache?: boolean } = {}
): Promise<{
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
}> {
  const cleanId = (identifier || '').trim();
  if (!cleanId) return { customer: null, patient: null };

  const isEmail = cleanId.includes('@');
  const emailLower = isEmail ? cleanId.toLowerCase() : undefined;

  try {
    let customer: CustomerDoc | null = null;
    let patient: PatientDoc | null = null;

    if (emailLower) {
      ({ customer, patient } = await resolveByEmail(emailLower, options.skipCache));
    } else {
      ({ customer, patient } = await resolveByPhone(cleanId, options.skipCache));
    }

    if (customer && !patient) {
      const patRes = await erpnext.get<PatientDoc[]>(
        buildErpNextQueryUrl('Patient', [['customer', '=', customer.name]], PATIENT_LOOKUP_FIELDS, true),
        PATIENT_LIST_SCHEMA,
        buildLookupCacheOpt(`patient-cust-${customer.name}`, options.skipCache)
      );
      patient = pickPrimaryPatient(patRes || [], emailLower);

      if (!patient && emailLower) {
        const patByEmail = await erpnext.get<PatientDoc[]>(
          buildErpNextQueryUrl('Patient', [['email', '=', emailLower]], PATIENT_LOOKUP_FIELDS, true),
          PATIENT_LIST_SCHEMA,
          buildLookupCacheOpt(`patient-email-${emailLower}`, options.skipCache)
        );
        patient = pickPrimaryPatient(patByEmail || [], emailLower);
        if (patient?.customer && patient.customer !== customer.name) {
          const patientCustomer = await fetchLinkedCustomerById(patient.customer, options.skipCache);
          if (patientCustomer) {
            customer = patientCustomer;
          }
        }
      } else if (!patient && !isEmail) {
        const searchDigits = normalizePhoneForSearch(cleanId);
        if (searchDigits) {
          const patByPhone = await erpnext.get<PatientDoc[]>(
            buildErpNextQueryUrl('Patient', [['mobile', 'like', `%${searchDigits}%`]], PATIENT_LOOKUP_FIELDS, true),
            PATIENT_LIST_SCHEMA,
            buildLookupCacheOpt(`patient-phone-${searchDigits}`, options.skipCache)
          );
          patient = pickPrimaryPatient(patByPhone || []);
          if (patient?.customer && patient.customer !== customer.name) {
            const patientCustomer = await fetchLinkedCustomerById(patient.customer, options.skipCache);
            if (patientCustomer) {
              customer = patientCustomer;
            }
          }
        }
      }
    }

    return { customer, patient };
  } catch (err) {
    console.error('[ERPNext Services] Error resolving patient by identifier:', {
      identifierKind: isEmail ? 'email' : 'phone',
      error: err,
    });
    throw err;
  }
}

/**
 * Retrieves the Patient record by patient ID (e.g. PAT-0001 or Name)
 */
export async function getPatientProfile(
  patientId: string,
  options?: { skipCache?: boolean }
): Promise<PatientDoc | null> {
  if (!patientId) return null;

  try {
    return await erpnext.get<PatientDoc>(
      `/api/resource/Patient/${encodeURIComponent(patientId)}`,
      PatientDocSchema,
      options?.skipCache
        ? { revalidate: 0 }
        : {
            tags: [`patient-${patientId}`],
            revalidate: 300,
          }
    );
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      return null;
    }
    console.warn(`[ERPNext Services] Patient profile fetch error for ${patientId}:`, err);
    return null;
  }
}

/**
 * Retrieves scheduled appointments or encounters for a patient
 */
export async function getPatientAppointments(patientId: string): Promise<AppointmentDoc[]> {
  if (!patientId) return [];

  const appointmentListSchema = z.array(AppointmentDocSchema);
  const limit = PATIENT_PROFILE_CONFIG.appointmentsFetchLimit;

  try {
    // 1. Try Patient Appointment doctype
    const appointments = await erpnext.get<AppointmentDoc[]>(
      `/api/resource/Patient Appointment?filters=[["patient","=","${encodeURIComponent(patientId)}"]]&fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner","practitioner_name","duration","custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot","billing_item","appointment_type","status","notes"]&order_by=appointment_date desc&limit_page_length=${limit}`,
      appointmentListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-appointment'],
        revalidate: 300,
      }
    );

    if (appointments && appointments.length > 0) {
      return appointments;
    }

    // 2. Fallback to Patient Encounter doctype if Marley HMS uses encounters
    return await erpnext.get<AppointmentDoc[]>(
      `/api/resource/Patient Encounter?filters=[["patient","=","${encodeURIComponent(patientId)}"]]&fields=["name","patient","encounter_date","encounter_time","practitioner_name","status","google_meet_link","clinical_notes"]&order_by=encounter_date desc&limit_page_length=${limit}`,
      appointmentListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-encounter'],
        revalidate: 300,
      }
    );
  } catch (err) {
    assertAppointmentSchemaError(err);
    console.error(`[ERPNext Services] Appointments fetch error for ${patientId}:`, err);
    throw err;
  }
}

/**
 * Retrieves patient vital signs history (weights, BMI, measurements)
 */
export async function getPatientVitalSigns(
  patientId: string,
  options?: { revalidate?: number }
): Promise<VitalSignsDoc[]> {
  if (!patientId) return [];

  const vitalsListSchema = z.array(VitalSignsDocSchema);

  try {
    return await erpnext.get<VitalSignsDoc[]>(
      `/api/resource/Vital Signs?filters=[["patient","=","${encodeURIComponent(patientId)}"]]&fields=["name","patient","appointment","signs_date","signs_time","weight","height","bmi","upper_waist","lower_waist","mid_waist","waist_to_height_ratio","bmi_class","body_mass_classification","bp_systolic","bp_diastolic","pulse","spo2","respiratory_rate","temperature","rbs","vital_signs_note","nutrition_note","owner","docstatus","creation","modified"]&order_by=signs_date desc,creation desc&limit_page_length=30`,
      vitalsListSchema,
      {
        tags: [`patient-${patientId}`, 'doctype-vital_signs'],
        revalidate: options?.revalidate ?? 300,
      }
    );
  } catch (err) {
    console.warn(`[ERPNext Services] Vital signs fetch error for ${patientId}:`, err);
    return [];
  }
}

/**
 * Retrieves vital signs linked directly to a Patient Appointment
 */
export async function getAppointmentVitalSigns(appointmentId: string): Promise<VitalSignsDoc | null> {
  if (!appointmentId) return null;
  const vitalsListSchema = z.array(VitalSignsDocSchema);
  try {
    const list = await erpnext.get<VitalSignsDoc[]>(
      `/api/resource/Vital Signs?filters=[["appointment","=","${encodeURIComponent(appointmentId)}"]]&fields=["name","patient","appointment","signs_date","signs_time","weight","height","bmi","upper_waist","lower_waist","mid_waist","waist_to_height_ratio","bmi_class","body_mass_classification","bp_systolic","bp_diastolic","pulse","spo2","respiratory_rate","temperature","rbs","vital_signs_note","nutrition_note","owner","docstatus","creation","modified"]&order_by=signs_date desc,creation desc&limit_page_length=1`,
      vitalsListSchema,
      { revalidate: 0 }
    );
    return list[0] ?? null;
  } catch (err) {
    console.warn(`[ERPNext Services] Appointment vital signs fetch error for ${appointmentId}:`, err);
    return null;
  }
}

import { clinicalDocumentRepository } from '@/modules/storage/infrastructure/erpnext-clinical-document.repository';

/**
 * Retrieves clinical files attached to a patient via the unified clinical document repository.
 * Fails loud on ERPNext API or schema errors.
 */
export async function getPatientFiles(
  patientId: string,
  category?: DocumentCategory
): Promise<ClinicalFile[]> {
  return clinicalDocumentRepository.listByPatient(patientId, category);
}

/**
 * Retrieves customer sales invoices (Subscriptions, Packages & Billing history)
 */
export async function getPatientInvoices(customerId: string): Promise<SalesInvoiceDoc[]> {
  if (!customerId) return [];

  const invoiceListSchema = z.array(SalesInvoiceDocSchema);

  try {
    return await erpnext.get<SalesInvoiceDoc[]>(
      `/api/resource/Sales Invoice?filters=[["customer","=","${encodeURIComponent(customerId)}"],["docstatus","=",1]]&fields=["name","customer","posting_date","due_date","grand_total","status","currency"]&order_by=posting_date desc&limit_page_length=15`,
      invoiceListSchema,
      {
        tags: [`customer-${customerId}`, 'doctype-sales_invoice'],
        revalidate: 300,
      }
    );
  } catch (err) {
    console.warn(`[ERPNext Services] Sales Invoices fetch error for customer ${customerId}:`, err);
    return [];
  }
}

/**
 * Retrieves raw digital products from ERPNext (Item group: 'Products')
 * Used internally for validation, variant access, and secure downloads.
 */
export async function getRawStoreProducts(): Promise<StoreProductItem[]> {
  try {
    const filters = JSON.stringify([
      ['item_group', '=', 'Products'],
      ['disabled', '=', 0],
    ]);
    const fields = JSON.stringify([
      'name',
      'item_code',
      'item_name',
      'item_group',
      'description',
      'standard_rate',
      'is_published_on_web',
      'disabled',
    ]);

    return await erpnext.get<StoreProductItem[]>(
      `/api/resource/Item?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&limit_page_length=50`,
      z.array(StoreProductItemSchema),
      {
        tags: ['doctype-item'],
        revalidate: 300,
      }
    );
  } catch (err) {
    console.warn('[ERPNext Services] getRawStoreProducts fetch error:', err);
    return [];
  }
}

/**
 * Retrieves client-safe store products.
 * Strictly excludes any private digital download links or storage paths.
 * Real multi-currency prices are fetched directly from ERPNext Item Price records.
 */
export async function getStoreProducts(): Promise<PublicStoreProduct[]> {
  const items = await getRawStoreProducts();
  if (items.length === 0) return [];

  const itemCodes = items.map((it) => it.item_code);
  const priceFilters = JSON.stringify([['item_code', 'in', itemCodes]]);
  const priceFields = JSON.stringify(['item_code', 'currency', 'price_list_rate']);

  let itemPrices: Array<{ item_code: string; currency: string; price_list_rate: number }> = [];
  try {
    itemPrices = await erpnext.get<
      Array<{ item_code: string; currency: string; price_list_rate: number }>
    >(
      `/api/resource/Item Price?filters=${encodeURIComponent(priceFilters)}&fields=${encodeURIComponent(priceFields)}&limit_page_length=100`,
      z.array(
        z.object({
          item_code: z.string(),
          currency: z.string(),
          price_list_rate: z.number(),
        })
      ),
      { tags: ['doctype-item-price'], revalidate: 300 }
    );
  } catch (err) {
    console.error('[ERPNext Services] getStoreProducts: failed to fetch Item Prices:', err);
    throw new Error('Failed to fetch store product prices from ERPNext master data');
  }

  const pricesByItem = new Map<string, Record<string, number>>();
  for (const p of itemPrices) {
    if (!pricesByItem.has(p.item_code)) {
      pricesByItem.set(p.item_code, {});
    }
    pricesByItem.get(p.item_code)![p.currency] = p.price_list_rate;
  }

  const validProducts: PublicStoreProduct[] = [];

  for (const doc of items) {
    const itemRates = pricesByItem.get(doc.item_code);
    if (!itemRates || Object.keys(itemRates).length === 0) {
      console.error(
        `[ERPNext Services] Digital product '${doc.item_code}' has no configured rates in ERPNext Item Price. Excluding from store.`
      );
      continue;
    }

    const prices: Record<string, { current: string; original: string; save: string }> = {};

    if (itemRates['EGP'] !== undefined) {
      prices['EGP'] = {
        current: `${itemRates['EGP']} ج.م`,
        original: `${itemRates['EGP']} ج.م`,
        save: '',
      };
    }
    if (itemRates['SAR'] !== undefined) {
      prices['SAR'] = {
        current: `${itemRates['SAR']} ر.س`,
        original: `${itemRates['SAR']} ر.س`,
        save: '',
      };
    }
    if (itemRates['AED'] !== undefined) {
      prices['AED'] = {
        current: `${itemRates['AED']} د.إ`,
        original: `${itemRates['AED']} د.إ`,
        save: '',
      };
    }
    if (itemRates['USD'] !== undefined) {
      prices['USD'] = {
        current: `$${itemRates['USD']}`,
        original: `$${itemRates['USD']}`,
        save: '',
      };
    }

    const highlights = doc.highlights_ar
      ? doc.highlights_ar.split('\n').map((s) => s.trim()).filter(Boolean)
      : [];

    const slug = doc.item_slug || doc.item_code.replace(/^prod_/, '');
    const title = doc.marketing_title_ar || doc.item_name;
    const sub = doc.marketing_subtitle_ar || doc.description || '';

    validProducts.push(
      PublicStoreProductSchema.parse({
        id: doc.name,
        itemCode: doc.item_code,
        itemSlug: slug,
        title,
        sub,
        type: 'دليل رقمي تفاعلي',
        bestseller: doc.item_code.includes('secrets') || doc.item_code.includes('ideal-weight'),
        coverImageUrl: doc.cover_image_url || undefined,
        highlights,
        prices,
        officialUrl: `https://nutri-shift.com/products/${slug}`,
        waText: `مرحباً نيوتري شيفت، أريد الاستفسار عن ${title}`,
      })
    );
  }

  return validProducts;
}

/**
 * Retrieves the list of purchased digital products for a customer.
 * Cross-references customer Sales Invoices with child table items, or unlocks all if VIP subscriber.
 */
export async function getCustomerPurchasedItems(
  customerId: string,
  subscriptionTier?: string
): Promise<PurchasedDigitalProduct[]> {
  const storeItems = await getRawStoreProducts();
  if (storeItems.length === 0) return [];

  // 1. If customer is a VIP or comprehensive tier subscriber, automatically grant access to all guides as tier perk
  if (subscriptionTier && ['vip', 'elite', 'gold', 'pro'].includes(subscriptionTier.toLowerCase())) {
    return storeItems.map((item) =>
      PurchasedDigitalProductSchema.parse({
        id: item.name,
        itemCode: item.item_code,
        itemSlug: item.item_slug || item.item_code.replace(/^prod_/, ''),
        title: item.marketing_title_ar || item.item_name,
        sub: item.marketing_subtitle_ar || item.description,
        coverImageUrl: item.cover_image_url || undefined,
        purchaseDate: getClinicToday(),
        accessType: 'subscription_included',
        format: 'html_interactive',
      })
    );
  }

  if (!customerId) return [];

  try {
    const invoicedCodeSet = new Set<string>();
    const assignedCodeSet = new Set<string>();
    const assignedAllowDownloadMap = new Map<string, boolean>();
    const itemDateMap = new Map<string, string>();

    // 2. Fetch customer's submitted paid sales invoices
    const invoices = await erpnext.get<Array<{ name: string; posting_date?: string }>>(
      `/api/resource/Sales Invoice?filters=[["customer","=","${encodeURIComponent(customerId)}"],["docstatus","=",1]]&fields=["name","posting_date"]&limit_page_length=50`,
      z.array(z.object({ name: z.string(), posting_date: z.string().optional() })),
      {
        tags: [`customer-${customerId}`, 'doctype-sales_invoice'],
        revalidate: 300,
      }
    );

    // 3. Fetch full invoices only when present; do NOT early-return before Step 4
    if (invoices && invoices.length > 0) {
      const detailedInvoices = await Promise.all(
        invoices.map(async (inv) => {
          return erpnext.get<{ name: string; items?: Array<{ item_code?: string | null }> }>(
            `/api/resource/Sales Invoice/${encodeURIComponent(inv.name)}`,
            z.object({
              name: z.string(),
              items: z.array(z.object({ item_code: z.string().optional().nullable() })).optional(),
            }),
            { tags: [`sales_invoice-${inv.name}`], revalidate: 300 }
          );
        })
      );

      const invoiceDateMap = new Map(invoices.map((inv) => [inv.name, inv.posting_date]));
      for (const inv of detailedInvoices) {
        if (!inv?.items) continue;
        for (const item of inv.items) {
          if (!item.item_code) {
            console.error(
              `[ERPNext Services] Sales Invoice '${inv.name}' has an item with null/empty item_code.`
            );
            continue;
          }
          invoicedCodeSet.add(item.item_code);
          const pDate = invoiceDateMap.get(inv.name);
          if (pDate && !itemDateMap.has(item.item_code)) {
            itemDateMap.set(item.item_code, pDate);
          }
        }
      }
    }

    // 4. Fetch directly assigned digital products from Customer DocType (FR-010)
    // Runs even when customer has 0 submitted Sales Invoices.
    try {
      const customerDoc = await erpnext.get<{
        custom_assigned_digital_products?: Array<{
          item_code: string;
          assigned_date?: string;
          valid_until?: string | null;
          allow_download?: number | boolean | null;
        }>;
      }>(
        `/api/resource/Customer/${encodeURIComponent(customerId)}?fields=["name","custom_assigned_digital_products"]`,
        z.object({
          custom_assigned_digital_products: z.array(
            z.object({
              item_code: z.string(),
              assigned_date: z.string().optional(),
              valid_until: z.string().nullable().optional(),
              allow_download: z.union([z.number(), z.boolean()]).nullable().optional(),
            })
          ).optional(),
        }).passthrough(),
        { tags: [`customer-assigned-${customerId}`], revalidate: 300 }
      );

      if (customerDoc?.custom_assigned_digital_products) {
        const today = getClinicToday();
        for (const assigned of customerDoc.custom_assigned_digital_products) {
          if (assigned.valid_until && assigned.valid_until < today) {
            continue;
          }
          assignedCodeSet.add(assigned.item_code);
          const allowDownload =
            assigned.allow_download === undefined || assigned.allow_download === null
              ? true
              : Boolean(assigned.allow_download);
          assignedAllowDownloadMap.set(assigned.item_code, allowDownload);
          if (assigned.assigned_date && !itemDateMap.has(assigned.item_code)) {
            itemDateMap.set(assigned.item_code, assigned.assigned_date);
          }
        }
      }
    } catch (assignedErr) {
      console.warn('[ERPNext Services] Assigned digital products notice:', assignedErr);
    }

    // Match purchased/assigned codes with available digital store items
    const matchingProducts: PurchasedDigitalProduct[] = [];
    for (const item of storeItems) {
      const isInvoiced = invoicedCodeSet.has(item.item_code) || invoicedCodeSet.has(item.name);
      const isAssigned = assignedCodeSet.has(item.item_code) || assignedCodeSet.has(item.name);
      if (!isInvoiced && !isAssigned) continue;

      const allowDownload = isInvoiced
        ? true
        : (assignedAllowDownloadMap.get(item.item_code) ??
          assignedAllowDownloadMap.get(item.name) ??
          true);

      matchingProducts.push(
        PurchasedDigitalProductSchema.parse({
          id: item.name,
          itemCode: item.item_code,
          itemSlug: item.item_slug || item.item_code.replace(/^prod_/, ''),
          title: item.marketing_title_ar || item.item_name,
          sub: item.marketing_subtitle_ar || item.description,
          coverImageUrl: item.cover_image_url || undefined,
          purchaseDate: itemDateMap.get(item.item_code) || itemDateMap.get(item.name) || undefined,
          accessType: isInvoiced ? 'purchased' : 'admin_grant',
          allowDownload,
          format: 'html_interactive',
        })
      );
    }

    return matchingProducts;
  } catch (err) {
    console.warn(`[ERPNext Services] getCustomerPurchasedItems error for customer ${customerId}:`, err);
    return [];
  }
}

/**
 * Records a new patient measurement in ERPNext Vital Signs with full anthropometric formulas
 */
export async function recordPatientVitalSigns(data: {
  patientId: string;
  appointmentId?: string;
  weight: number;
  height?: number;
  upperWaist?: number | string;
  lowerWaist?: number | string;
  midWaist?: number | string;
  bpSystolic?: number | string;
  bpDiastolic?: number | string;
  pulse?: number | string;
  spo2?: number | string;
  respiratoryRate?: number | string;
  temperature?: number | string;
  rbs?: number | string;
  notes?: string;
  gender?: string;
}): Promise<VitalSignsDoc> {
  const {
    patientId,
    appointmentId,
    weight,
    height,
    upperWaist,
    lowerWaist,
    midWaist,
    bpSystolic,
    bpDiastolic,
    pulse,
    spo2,
    respiratoryRate,
    temperature,
    rbs,
    notes,
    gender,
  } = data;

  const clinicNowParts = formatClinicDateTime().split(' ');
  const today = clinicNowParts[0] || getClinicToday();
  const rawTime = clinicNowParts[1] || '00:00:00';
  const now = rawTime.startsWith('24:') ? `00${rawTime.slice(2)}` : rawTime;

  // Clinical calculation engine
  const computed = computeClinicalMetrics({
    weight,
    height,
    upperWaist,
    lowerWaist,
    midWaist,
    gender,
  });

  const clinicalNote =
    notes?.trim() ||
    `خصر علوي: ${upperWaist || '-'} سم | خصر سفلي: ${lowerWaist || '-'} سم | خصر متوسط: ${computed.midWaist || '-'} سم | تصنيف: ${computed.bmiClass}`;

  const payload: Record<string, unknown> = {
    patient: patientId,
    appointment: appointmentId || null,
    signs_date: today,
    signs_time: now,
    weight: computed.weight,
    height: computed.normalizedHeightM,
    bmi: computed.bmi,
    upper_waist: upperWaist ? parseFloat(upperWaist as string) : null,
    lower_waist: lowerWaist ? parseFloat(lowerWaist as string) : null,
    mid_waist: computed.midWaist || null,
    waist_to_height_ratio: computed.whtr,
    bmi_class: computed.bmiClass || null,
    body_mass_classification: computed.bodyMassClass || null,
    bp_systolic: bpSystolic != null ? String(bpSystolic) : null,
    bp_diastolic: bpDiastolic != null ? String(bpDiastolic) : null,
    pulse: pulse != null ? String(pulse) : null,
    spo2:
      spo2 != null && String(spo2).trim() !== '' && Number.isFinite(Number(spo2))
        ? Math.round(Number(spo2))
        : null,
    respiratory_rate: respiratoryRate != null ? String(respiratoryRate) : null,
    temperature: temperature != null ? String(temperature) : null,
    rbs: rbs != null ? parseFloat(rbs as string) : null,
    vital_signs_note: clinicalNote,
    nutrition_note: clinicalNote,
  };

  return erpnext.post<VitalSignsDoc>(
    '/api/resource/Vital Signs',
    VitalSignsDocSchema,
    payload
  );
}

/**
 * Normalizes country name from Arabic or localized string to ERPNext standard
 */
export function normalizeCountry(countryInput?: string): string {
  if (!countryInput) return 'Egypt';
  const c = countryInput.trim().toLowerCase();

  const map: Record<string, string> = {
    'مصر': 'Egypt',
    'egypt': 'Egypt',
    'eg': 'Egypt',
    'السعودية': 'Saudi Arabia',
    'المملكة العربية السعودية': 'Saudi Arabia',
    'saudi arabia': 'Saudi Arabia',
    'sa': 'Saudi Arabia',
    'ksa': 'Saudi Arabia',
    'الإمارات': 'United Arab Emirates',
    'الامارات': 'United Arab Emirates',
    'الإمارات العربية المتحدة': 'United Arab Emirates',
    'united arab emirates': 'United Arab Emirates',
    'uae': 'United Arab Emirates',
    'ae': 'United Arab Emirates',
    'الكويت': 'Kuwait',
    'kuwait': 'Kuwait',
    'kw': 'Kuwait',
    'قطر': 'Qatar',
    'qatar': 'Qatar',
    'qa': 'Qatar',
    'البحرين': 'Bahrain',
    'عمان': 'Oman',
    'الأردن': 'Jordan',
  };

  return map[c] || 'Egypt';
}

/**
 * Idempotently syncs a member (Google or Credentials) into ERPNext Customer and Patient
 */
export async function syncMemberWithERPNext(data: {
  email: string;
  name?: string;
  phone?: string;
  country?: string;
  countryCode?: string;
  governorate?: string | null;
  city?: string | null;
  address?: string | null;
  sex?: 'Male' | 'Female' | 'Other';
  dob?: string | null;
  custom_primary_goal?: string | null;
  customer?: string;
  custom_family_role?: string;
  custom_primary_patient?: string;
  custom_insurance_company?: string | null;
  custom_insurance_policy_no?: string | null;
  custom_insurance_code?: string | null;
  custom_insurance_plan?: string | null;
  custom_insurance_expiry?: string | null;
  custom_job_company?: string | null;
  custom_referral_source?: string | null;
}): Promise<{
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
  role: UserRole;
}> {
  const cleanEmail = data.email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Email is required for ERPNext sync');
  }

  const cleanName = data.name?.trim() || cleanEmail.split('@')[0];
  const cleanPhone = data.phone?.trim() || '';
  const normalizedCountryName = normalizeCountry(data.country);
  const resolvedSex = data.sex || 'Female';

  // 1. Resolve existing Customer & Patient
  let { customer, patient } = await resolvePatientByIdentifier(cleanEmail, { skipCache: true });

  // If a specific customer account was explicitly provided (e.g., family account linkage), use it directly
  if (data.customer) {
    customer = { name: data.customer } as CustomerDoc;
  }

  // 2. Upsert Customer if not exists
  if (!customer) {
    try {
      customer = await erpnext.post<CustomerDoc>(
        '/api/resource/Customer',
        CustomerDocSchema,
        {
          customer_name: cleanName,
          customer_type: 'Individual',
          customer_group: 'Commercial',
          territory: 'All Territories',
          email_id: cleanEmail,
          mobile_no: cleanPhone || undefined,
        }
      );
    } catch (custErr) {
      console.warn('[ERPNext Services] Customer creation notice:', custErr);
      const checkAgain = await resolvePatientByIdentifier(cleanEmail, { skipCache: true });
      customer = checkAgain.customer;
    }
  } else if (!data.customer && cleanPhone && customer.mobile_no !== cleanPhone) {
    try {
      customer = await erpnext.put<CustomerDoc>(
        `/api/resource/Customer/${encodeURIComponent(customer.name)}`,
        CustomerDocSchema,
        { mobile_no: cleanPhone }
      );
    } catch (err) {
      console.warn('[ERPNext Services] Customer phone update warning:', err);
    }
  }

  // 3. Upsert Patient if not exists
  let createdNewPatient = false;
  if (!patient && customer) {
    try {
      const { ERPNextPatientGateway } = await import(
        '@/modules/patients/infrastructure/erpnext-patient.gateway'
      );
      const patientGateway = new ERPNextPatientGateway();
      patient = await patientGateway.createPatient({
        first_name: cleanName,
        middle_name: '',
        last_name: '',
        patient_name: cleanName,
        customer: customer.name,
        sex: resolvedSex,
        dob: data.dob || undefined,
        custom_primary_goal: data.custom_primary_goal || undefined,
        country: normalizedCountryName,
        mobile: cleanPhone || undefined,
        email: cleanEmail,
        custom_family_role: data.custom_family_role || undefined,
        custom_primary_patient: data.custom_primary_patient || undefined,
        custom_insurance_company: data.custom_insurance_company || undefined,
        custom_insurance_policy_no: data.custom_insurance_policy_no || undefined,
        custom_insurance_code: data.custom_insurance_code || undefined,
        custom_insurance_plan: data.custom_insurance_plan || undefined,
        custom_insurance_expiry: data.custom_insurance_expiry || undefined,
        custom_job_company: data.custom_job_company || undefined,
        custom_referral_source: data.custom_referral_source || undefined,
      });
      createdNewPatient = true;
    } catch (patErr) {
      console.warn('[ERPNext Services] Patient creation notice:', patErr);
      const checkAgain = await resolvePatientByIdentifier(cleanEmail, { skipCache: true });
      patient = checkAgain.patient;
    }
  }

  // 4. Sync Address in ERPNext if provided (Address.city is mandatory in ERPNext)
  const trimmedAddress = data.address?.trim() || '';
  const trimmedCity = data.city?.trim() || '';
  const trimmedGovernorate = data.governorate?.trim() || '';
  if (patient && (trimmedAddress || trimmedCity || trimmedGovernorate)) {
    const resolvedCity = trimmedCity || trimmedGovernorate || normalizedCountryName;
    const resolvedLine1 = trimmedAddress || trimmedCity || trimmedGovernorate || 'Home Address';
    try {
      await erpnext.post(
        '/api/resource/Address',
        z.any(),
        {
          address_title: `${cleanName} - Home`,
          address_type: 'Personal',
          address_line1: resolvedLine1,
          city: resolvedCity,
          state: trimmedGovernorate || undefined,
          country: normalizedCountryName,
          phone: cleanPhone || undefined,
          is_primary_address: 1,
          links: [
            { link_doctype: 'Patient', link_name: patient.name },
            ...(customer ? [{ link_doctype: 'Customer', link_name: customer.name }] : []),
          ],
        }
      );
    } catch (addrErr) {
      console.warn('[ERPNext Services] Address creation notice:', addrErr);
    }
  }

  // 5. Sync Patient Insurance Policy in ERPNext if provided
  if (patient && data.custom_insurance_company && data.custom_insurance_policy_no) {
    try {
      await ensurePatientInsurancePolicy({
        patientId: patient.name,
        patientName: cleanName,
        mobile: cleanPhone,
        sex: resolvedSex,
        dob: data.dob || undefined,
        insurancePayor: data.custom_insurance_company,
        insurancePlan: data.custom_insurance_plan || undefined,
        policyNumber: data.custom_insurance_policy_no,
        policyExpiry: data.custom_insurance_expiry || undefined,
      });
    } catch (insErr) {
      console.warn('[ERPNext Services] Insurance Policy sync notice:', insErr);
    }
  }

  // 5.5 Trigger non-blocking outbound external sync when a new Patient is created
  if (createdNewPatient && patient && customer) {
    const { triggerPatientExternalSyncSafe } = await import(
      '@/modules/integrations/application/patient-external-sync.service'
    );
    await triggerPatientExternalSyncSafe({
      patientId: patient.name,
      customerId: customer.name,
      familyRole: data.custom_family_role || patient.custom_family_role || undefined,
      primaryPatientId: data.custom_primary_patient || patient.custom_primary_patient || undefined,
      fullName: cleanName,
      email: cleanEmail,
      mobile: cleanPhone || undefined,
      sex: resolvedSex,
      dob: data.dob || undefined,
      country: normalizedCountryName,
      governorate: data.governorate || undefined,
      city: data.city || undefined,
      addressLine1: data.address || undefined,
      eventType: 'patient.created',
    });
  }

  let role: UserRole = 'free';
  if (patient?.custom_subscription_tier) {
    const tier = patient.custom_subscription_tier.toLowerCase();
    if (tier === 'paid' || tier === 'premium' || tier === 'pro') {
      role = 'paid';
    } else if (tier === 'admin') {
      role = 'admin';
    }
  }

  return { customer, patient, role };
}

async function checkERPNextUserExists(cleanEmail: string): Promise<boolean> {
  try {
    await erpnext.get<unknown>(
      `/api/resource/User/${encodeURIComponent(cleanEmail)}`,
      z.unknown(),
      { revalidate: 0 }
    );
    return true;
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      return false;
    }
    throw err;
  }
}

async function createFrappeUserRecord(
  cleanEmail: string,
  cleanName: string,
  password: string,
  phone?: string
): Promise<void> {
  await erpnextUserAdminGateway.createFrappeUser({
    email: cleanEmail,
    fullName: cleanName,
    password,
    userType: STAFF_DIRECTORY_CONFIG.websiteUserType,
    roles: [AUTH_CONFIG.erpnext.defaultUserRole],
    mobileNo: phone?.trim() || undefined,
  });
}

async function rollbackFrappeUserRecord(cleanEmail: string): Promise<void> {
  try {
    await erpnextUserAdminGateway.deleteFrappeUser(cleanEmail);
  } catch (rollbackErr) {
    console.error('[createERPNextUserWithPassword] Rollback user deletion failed:', {
      email: cleanEmail,
      error: rollbackErr,
    });
  }
}

interface UserRegistrationResult {
  success: boolean;
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
  role: UserRole;
  error?: string;
  statusCode?: number;
}

function buildRegistrationFailure(
  statusCode: number,
  error: string,
  role: UserRole = 'customer'
): UserRegistrationResult {
  return { success: false, statusCode, customer: null, patient: null, role, error };
}

async function ensureFrappeUserCreated(
  cleanEmail: string,
  cleanName: string,
  password: string,
  locale: AuthCopyLocale,
  phone?: string
): Promise<UserRegistrationResult | null> {
  const copy = getAuthCopy(locale);

  try {
    const userExists = await checkERPNextUserExists(cleanEmail);
    if (userExists) {
      return buildRegistrationFailure(409, copy.errors.emailAlreadyRegistered);
    }
  } catch (checkErr) {
    console.error('[createERPNextUserWithPassword] Failed checking existing Frappe User:', {
      email: cleanEmail,
      error: checkErr,
    });
    return buildRegistrationFailure(502, copy.errors.networkError);
  }

  try {
    await createFrappeUserRecord(cleanEmail, cleanName, password, phone);
    return null;
  } catch (createErr) {
    const rawMessage = createErr instanceof Error ? createErr.message : String(createErr);
    const statusCode = createErr instanceof ERPNextApiError && createErr.status === 417 ? 400 : 500;
    console.error('[createERPNextUserWithPassword] Frappe User creation failed:', {
      email: cleanEmail,
      statusCode,
      rawMessage,
    });
    return buildRegistrationFailure(statusCode, mapFrappeAuthError(rawMessage, locale));
  }
}

async function provisionCustomerForRegistration(
  cleanEmail: string,
  cleanName: string,
  phone: string | undefined,
  country: string | undefined
): Promise<CustomerDoc | null> {
  const { ERPNextCustomerGateway } = await import('@/modules/patients/infrastructure/erpnext-customer.gateway');
  const customerGateway = new ERPNextCustomerGateway();
  const existing = await customerGateway.findCustomerByIdentifier(cleanEmail, { skipCache: true });
  if (existing) return existing;

  try {
    return await customerGateway.createCustomer({
      customer_name: cleanName,
      email_id: cleanEmail,
      mobile_no: phone,
      territory: resolveCustomerTerritory(country),
    });
  } catch (custErr) {
    console.error('[createERPNextUserWithPassword] Customer creation failed:', {
      email: cleanEmail,
      error: custErr,
    });
    return customerGateway.findCustomerByIdentifier(cleanEmail, { skipCache: true });
  }
}

/**
 * Creates an ERPNext User with a password and links Customer profile (fail-loud).
 */
export async function createERPNextUserWithPassword(data: {
  email: string;
  name: string;
  password: string;
  phone?: string;
  country?: string;
  locale?: AuthCopyLocale;
  countryCode?: string;
  governorate?: string | null;
  city?: string | null;
  address?: string | null;
}): Promise<UserRegistrationResult> {
  const locale: AuthCopyLocale = data.locale === 'en' ? 'en' : 'ar';
  const copy = getAuthCopy(locale);
  const cleanEmail = data.email.trim().toLowerCase();
  const cleanName = data.name.trim() || cleanEmail.split('@')[0];

  if (!cleanEmail || !cleanEmail.includes('@')) {
    return buildRegistrationFailure(400, copy.errors.invalidEmail, 'free');
  }
  if (!data.password || data.password.length < AUTH_CONFIG.password.minLength) {
    return buildRegistrationFailure(400, copy.errors.invalidPasswordLength, 'free');
  }

  const userError = await ensureFrappeUserCreated(cleanEmail, cleanName, data.password, locale, data.phone);
  if (userError) return userError;

  const customer = await provisionCustomerForRegistration(cleanEmail, cleanName, data.phone, data.country);
  if (!customer) {
    await rollbackFrappeUserRecord(cleanEmail);
    return buildRegistrationFailure(500, copy.errors.frappeCustomerCreateFailed);
  }

  return { success: true, customer, patient: null, role: 'customer' };
}

/**
 * Requests password reset via ERPNext
 */
export async function resetERPNextPassword(email: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return false;

  try {
    await erpnext.post(
      '/api/method/frappe.core.doctype.user.user.reset_password',
      z.any(),
      { user: cleanEmail }
    );
    return true;
  } catch (err) {
    console.warn('[ERPNext Services] Reset password notice:', err);
    return true;
  }
}

/**
 * Interface for ERPNext Care Package Item Raw Document
 */
interface ERPNextItemCareDoc {
  name: string;
  item_code: string;
  item_name: string;
  marketing_title_ar?: string | null;
  marketing_title_en?: string | null;
  marketing_subtitle_ar?: string | null;
  marketing_subtitle_en?: string | null;
  page_content?: string | null;
}

/**
 * Retrieves care packages dynamically from ERPNext master data.
 * ERPNext Item.page_content serves as the authoritative Single Source of Truth (SSOT).
 * Strict fail-loud validation ensures no corrupted prices or missing tiers ever reach clients.
 */
export async function getPortalCarePackages(options?: {
  lang?: 'ar' | 'en';
}): Promise<PortalCarePackage[]> {
  const lang = options?.lang || 'ar';

  const filters = JSON.stringify([
    ['item_code', 'in', ORDERED_CARE_PACKAGE_ITEM_CODES],
    ['disabled', '=', 0],
  ]);
  const fields = JSON.stringify([
    'name',
    'item_code',
    'item_name',
    'marketing_title_ar',
    'marketing_title_en',
    'marketing_subtitle_ar',
    'marketing_subtitle_en',
    'page_content',
  ]);

  let rawItems: ERPNextItemCareDoc[];
  try {
    rawItems = await erpnext.get<ERPNextItemCareDoc[]>(
      `/api/resource/Item?filters=${encodeURIComponent(filters)}&fields=${encodeURIComponent(fields)}&limit_page_length=20`,
      z.array(
        z.object({
          name: z.string(),
          item_code: z.string(),
          item_name: z.string(),
          marketing_title_ar: z.string().optional().nullable(),
          marketing_title_en: z.string().optional().nullable(),
          marketing_subtitle_ar: z.string().optional().nullable(),
          marketing_subtitle_en: z.string().optional().nullable(),
          page_content: z.string().optional().nullable(),
        })
      ),
      {
        tags: [...CARE_CACHE_CONFIG.tags],
        revalidate: CARE_CACHE_CONFIG.revalidateSeconds,
      }
    );
  } catch (fetchErr) {
    console.error('[ERPNext Services] Failed to query care package items from ERPNext:', fetchErr);
    throw new Error(
      `Failed to load care packages from ERPNext: ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}`
    );
  }

  if (!rawItems || rawItems.length === 0) {
    throw new Error(
      `[ERPNext Services] No care package items found in ERPNext. Required codes: ${ORDERED_CARE_PACKAGE_ITEM_CODES.join(', ')}`
    );
  }

  const itemsMap = new Map<string, ERPNextItemCareDoc>(rawItems.map((it) => [it.item_code, it]));

  // Strict Fail-Loud check: verify that all 4 canonical packages exist
  for (const requiredCode of ORDERED_CARE_PACKAGE_ITEM_CODES) {
    if (!itemsMap.has(requiredCode)) {
      throw new Error(`[ERPNext Services] Required care package item missing from ERPNext: ${requiredCode}`);
    }
  }

  const resultPackages: PortalCarePackage[] = [];

  for (const itemCode of ORDERED_CARE_PACKAGE_ITEM_CODES) {
    const doc = itemsMap.get(itemCode)!;
    if (!doc.page_content) {
      throw new Error(`[ERPNext Services] Care package '${doc.item_code}' is missing page_content in ERPNext`);
    }

    let parsedContent: ERPNextItemPageContentPricing;
    try {
      const json = JSON.parse(doc.page_content);
      parsedContent = ERPNextItemPageContentPricingSchema.parse(json);
    } catch (parseErr) {
      throw new Error(
        `[ERPNext Services] Care package '${doc.item_code}' has invalid page_content JSON or failed schema validation: ${
          parseErr instanceof Error ? parseErr.message : String(parseErr)
        }`
      );
    }

    const base1m = parsedContent.pricing_matrix['1'];
    if (!base1m) {
      throw new Error(
        `[ERPNext Services] Care package '${doc.item_code}' missing 1-month baseline in pricing_matrix`
      );
    }

    const title =
      lang === 'en'
        ? doc.marketing_title_en || doc.item_name
        : doc.marketing_title_ar || doc.item_name;
    const subtitle =
      lang === 'en'
        ? doc.marketing_subtitle_en || ''
        : doc.marketing_subtitle_ar || '';
    const badge =
      lang === 'en'
        ? parsedContent.badge_en || ''
        : parsedContent.badge_ar || '';
    const features =
      lang === 'en'
        ? parsedContent.clinical_features_en
        : parsedContent.clinical_features_ar;

    const durationsMap: Record<string, Record<SupportedCareCurrency, DurationPriceBreakdown>> = {};
    const waTextMap: Record<string, Record<SupportedCareCurrency, string>> = {};

    for (const dur of CARE_PACKAGE_DURATIONS) {
      const durStr = String(dur);
      const durRates = parsedContent.pricing_matrix[durStr];
      if (!durRates) {
        throw new Error(
          `[ERPNext Services] Care package '${doc.item_code}' missing duration '${dur}' in pricing_matrix`
        );
      }

      const currencyBreakdowns: Record<SupportedCareCurrency, DurationPriceBreakdown> = {} as Record<
        SupportedCareCurrency,
        DurationPriceBreakdown
      >;
      const currencyWaTexts: Record<SupportedCareCurrency, string> = {} as Record<
        SupportedCareCurrency,
        string
      >;

      for (const curr of SUPPORTED_CARE_CURRENCIES) {
        const bundlePrice = durRates[curr];
        const basePrice = base1m[curr];
        const originalPrice = basePrice * dur;
        const discountPercent =
          dur > 1 && originalPrice > bundlePrice
            ? Math.round(((originalPrice - bundlePrice) / originalPrice) * 100)
            : 0;
        const monthlyRate = Math.round(bundlePrice / dur);

        let badgeText: string | undefined;
        if (dur === 6) {
          badgeText =
            lang === 'en'
              ? durRates.badge_en || 'Extra Savings'
              : durRates.badge_ar || 'توفير إضافي';
        } else if (dur === 12) {
          badgeText =
            lang === 'en'
              ? durRates.badge_en || 'Best Value'
              : durRates.badge_ar || 'أفضل قيمة';
        } else if (durRates.badge_ar || durRates.badge_en) {
          badgeText = lang === 'en' ? durRates.badge_en : durRates.badge_ar;
        }

        const totalFormatted = formatCareCurrency(bundlePrice, curr, lang);
        const monthlyFormatted = formatCareCurrency(monthlyRate, curr, lang);
        const originalFormatted = formatCareCurrency(originalPrice, curr, lang);

        currencyBreakdowns[curr] = {
          totalFormatted,
          totalRaw: bundlePrice,
          monthlyFormatted,
          monthlyRaw: monthlyRate,
          originalFormatted,
          originalRaw: originalPrice,
          discountPercent,
          badge: badgeText,
        };

        currencyWaTexts[curr] = generateCareWhatsAppUrl({
          packageTitle: title,
          durationMonths: dur,
          currency: curr,
          priceFormatted: totalFormatted,
          lang,
        });
      }

      durationsMap[durStr] = currencyBreakdowns;
      waTextMap[durStr] = currencyWaTexts;
    }

    const pkg = PortalCarePackageSchema.parse({
      id: doc.item_code,
      itemCode: doc.item_code,
      key: parsedContent.key,
      title,
      subtitle,
      badge,
      popular: parsedContent.popular,
      features,
      durations: durationsMap,
      waText: waTextMap,
    });

    resultPackages.push(pkg);
  }

  return resultPackages;
}


