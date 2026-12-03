import { Country } from 'country-state-city';
import {
  PORTAL_BLOOD_GROUPS,
  PORTAL_MARITAL_STATUSES,
  PORTAL_PROFILE_CONFIG,
  type PortalBloodGroup,
  type PortalMaritalStatus,
} from '@/config/portal-profile';
import { resolveCustomerTerritory } from '@/config/auth';
import { getCountryEnglishName } from '@/lib/locations/location-helpers';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { updateGhostMemberName } from '@/lib/ghost/admin';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';
import {
  ERPNextAddressGateway,
  type PrimaryAddressDoc,
} from '../infrastructure/erpnext-address.gateway';
import { ERPNextCustomerGateway } from '../infrastructure/erpnext-customer.gateway';
import { ERPNextPatientGateway } from '../infrastructure/erpnext-patient.gateway';
import { ERPNextUserGateway } from '../infrastructure/erpnext-user.gateway';
import {
  triggerPatientExternalSyncSafe,
  type PatientExternalSyncTrigger,
} from '@/modules/integrations/application/patient-external-sync.service';
import type {
  PortalProfileSnapshot,
  ProfileSyncTargetStatus,
  ProfileTargetSyncReport,
  UpdatePortalProfileParsed,
} from '../domain/portal-profile.types';

export interface PortalProfileServiceDeps {
  patientGateway: Pick<ERPNextPatientGateway, 'findPatientByCode' | 'updatePatientDemographics'>;
  customerGateway: Pick<
    ERPNextCustomerGateway,
    'getCustomerById' | 'findCustomerByIdentifier' | 'updateCustomerProfile'
  >;
  addressGateway: Pick<
    ERPNextAddressGateway,
    'findPrimaryAddressForEntity' | 'upsertPrimaryAddress'
  >;
  userGateway: Pick<
    ERPNextUserGateway,
    'getUserByEmail' | 'updateUserDisplayName' | 'verifyCurrentPassword' | 'updateUserPassword'
  >;
  syncGhostName: (email: string, fullName: string) => Promise<boolean>;
  syncExternalPatient?: (trigger: PatientExternalSyncTrigger) => Promise<unknown>;
}

function createDefaultDeps(): PortalProfileServiceDeps {
  return {
    patientGateway: new ERPNextPatientGateway(),
    customerGateway: new ERPNextCustomerGateway(),
    addressGateway: new ERPNextAddressGateway(),
    userGateway: new ERPNextUserGateway(),
    syncGhostName: updateGhostMemberName,
    syncExternalPatient: triggerPatientExternalSyncSafe,
  };
}

function resolveCountryCodeFromName(countryName?: string | null): string {
  const clean = (countryName || '').trim();
  if (!clean) return PORTAL_PROFILE_CONFIG.validation.defaultCountryCode;
  if (clean.length === 2) return clean.toUpperCase();

  const lower = clean.toLowerCase();
  if (lower === 'egypt' || lower === 'مصر') return 'EG';
  if (lower === 'saudi arabia' || lower === 'ksa' || lower === 'السعودية') return 'SA';
  if (lower === 'uae' || lower === 'united arab emirates' || lower === 'الإمارات') return 'AE';

  const matched = Country.getAllCountries().find((c) => c.name.toLowerCase() === lower);
  return matched?.isoCode || PORTAL_PROFILE_CONFIG.validation.defaultCountryCode;
}

function normalizeBloodGroup(raw?: string | null): PortalBloodGroup | null {
  const clean = (raw || '').trim();
  return (PORTAL_BLOOD_GROUPS as readonly string[]).includes(clean)
    ? (clean as PortalBloodGroup)
    : null;
}

function normalizeMaritalStatus(raw?: string | null): PortalMaritalStatus | null {
  const clean = (raw || '').trim();
  return (PORTAL_MARITAL_STATUSES as readonly string[]).includes(clean)
    ? (clean as PortalMaritalStatus)
    : null;
}

function normalizeSex(raw?: string | null): 'Female' | 'Male' | null {
  if (raw === 'Female' || raw === 'Male') return raw;
  return null;
}

function buildSnapshot(params: {
  email: string;
  fallbackName?: string | null;
  customer: CustomerDoc | null;
  patient: PatientDoc | null;
  address: PrimaryAddressDoc | null;
}): PortalProfileSnapshot {
  const { email, fallbackName, customer, patient, address } = params;
  const resolvedCountry =
    address?.country?.trim() ||
    patient?.country?.trim() ||
    PORTAL_PROFILE_CONFIG.validation.defaultCountry;

  return {
    kind: patient ? 'patient' : 'customer',
    email,
    customerId: patient?.customer || customer?.name || null,
    patientId: patient?.name || null,
    fullName:
      patient?.patient_name?.trim() ||
      customer?.customer_name?.trim() ||
      fallbackName?.trim() ||
      email.split('@')[0] ||
      '',
    mobile: patient?.mobile?.trim() || customer?.mobile_no?.trim() || address?.phone?.trim() || '',
    country: resolvedCountry,
    countryCode: resolveCountryCodeFromName(resolvedCountry),
    governorate: address?.state?.trim() || '',
    city: address?.city?.trim() || '',
    addressLine1: address?.address_line1?.trim() || '',
    addressDocName: address?.name || null,
    dob: patient?.dob?.trim() || '',
    sex: normalizeSex(patient?.sex),
    bloodGroup: normalizeBloodGroup(patient?.blood_group),
    maritalStatus: normalizeMaritalStatus(patient?.marital_status),
    occupation: patient?.occupation?.trim() || '',
    status: patient?.status || null,
  };
}

/**
 * Pure server hydration of the authenticated user's Customer, Patient, and primary Address snapshot.
 */
export async function getPortalProfileSnapshot(
  identity: {
    email: string;
    name?: string | null;
    customerId?: string | null;
    patientId?: string | null;
  },
  deps: PortalProfileServiceDeps = createDefaultDeps()
): Promise<PortalProfileSnapshot> {
  const cleanEmail = identity.email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('[getPortalProfileSnapshot] Authenticated email is required');
  }

  const patient = identity.patientId
    ? await deps.patientGateway.findPatientByCode(identity.patientId)
    : null;

  const targetCustomerId = patient?.customer || identity.customerId || null;
  const customer = targetCustomerId
    ? await deps.customerGateway.getCustomerById(targetCustomerId, { skipCache: true })
    : await deps.customerGateway.findCustomerByIdentifier(cleanEmail, { skipCache: true });

  const address = await deps.addressGateway.findPrimaryAddressForEntity({
    patientId: patient?.name || null,
    customerId: customer?.name || targetCustomerId,
  });

  return buildSnapshot({
    email: cleanEmail,
    fallbackName: identity.name,
    customer,
    patient,
    address,
  });
}

function buildAddressLinks(customerId: string | null, patientId: string | null) {
  const links: Array<{ link_doctype: string; link_name: string }> = [];
  if (patientId) links.push({ link_doctype: 'Patient', link_name: patientId });
  if (customerId) links.push({ link_doctype: 'Customer', link_name: customerId });
  return links;
}

function hasAddressPayload(input: UpdatePortalProfileParsed, existingAddressName: string | null): boolean {
  return Boolean(
    existingAddressName ||
      input.governorate.trim() ||
      input.city.trim() ||
      input.addressLine1.trim()
  );
}

/**
 * Updates Frappe User, Customer, Patient (if linked), primary Address, and optional Ghost member.
 * Fails loud if any mandatory ERPNext target fails and returns a per-target sync report.
 */
export async function updatePortalProfile(
  identity: {
    email: string;
    customerId?: string | null;
    patientId?: string | null;
  },
  input: UpdatePortalProfileParsed,
  deps: PortalProfileServiceDeps = createDefaultDeps()
): Promise<{
  snapshot: PortalProfileSnapshot;
  syncReport: ProfileTargetSyncReport;
}> {
  const cleanEmail = identity.email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('[updatePortalProfile] Authenticated email is required');
  }

  const phoneIso = (input.phoneCountry || input.countryCode || 'eg').toLowerCase();
  const normalizedMobile = validatePhoneNumber(input.mobile, undefined, phoneIso).formatted || input.mobile.trim();
  const resolvedCountry = input.countryCode
    ? getCountryEnglishName(input.countryCode)
    : input.country;

  const currentSnapshot = await getPortalProfileSnapshot(identity, deps);
  const resolvedCustomerId = currentSnapshot.customerId;
  const resolvedPatientId = currentSnapshot.patientId;

  const syncReport: ProfileTargetSyncReport = {
    customer: 'skipped',
    patient: 'skipped',
    frappeUser: 'skipped',
    address: 'skipped',
    ghostMember: 'skipped',
  };

  if (resolvedCustomerId) {
    try {
      await deps.customerGateway.updateCustomerProfile({
        customerId: resolvedCustomerId,
        customerName: input.fullName,
        mobileNo: normalizedMobile,
        territory: resolveCustomerTerritory(resolvedCountry),
      });
      syncReport.customer = 'synced';
    } catch (err) {
      syncReport.customer = 'failed';
      throw err;
    }
  }

  if (resolvedPatientId) {
    try {
      await deps.patientGateway.updatePatientDemographics({
        patientId: resolvedPatientId,
        patientName: input.fullName,
        mobile: normalizedMobile,
        country: resolvedCountry,
        dob: input.dob || undefined,
        sex: input.sex ?? currentSnapshot.sex,
        bloodGroup: input.bloodGroup || null,
        maritalStatus: input.maritalStatus || null,
        occupation: input.occupation || null,
      });
      syncReport.patient = 'synced';
    } catch (err) {
      syncReport.patient = 'failed';
      throw err;
    }
  }

  try {
    const existingUser = await deps.userGateway.getUserByEmail(cleanEmail);
    if (existingUser) {
      await deps.userGateway.updateUserDisplayName(cleanEmail, input.fullName);
      syncReport.frappeUser = 'synced';
    }
  } catch (err) {
    syncReport.frappeUser = 'failed';
    throw err;
  }

  const links = buildAddressLinks(resolvedCustomerId, resolvedPatientId);
  if (links.length > 0 && hasAddressPayload(input, currentSnapshot.addressDocName)) {
    try {
      await deps.addressGateway.upsertPrimaryAddress({
        existingAddressName: currentSnapshot.addressDocName,
        title: `${input.fullName.trim()} - Home`,
        line1: input.addressLine1,
        city: input.city,
        state: input.governorate,
        country: resolvedCountry,
        phone: normalizedMobile,
        is_primary_address: 1,
        links,
      });
      syncReport.address = 'synced';
    } catch (err) {
      syncReport.address = 'failed';
      throw err;
    }
  }

  const ghostSynced: ProfileSyncTargetStatus = (await deps.syncGhostName(cleanEmail, input.fullName))
    ? 'synced'
    : 'skipped';
  syncReport.ghostMember = ghostSynced;

  const updatedSnapshot = await getPortalProfileSnapshot(
    {
      email: cleanEmail,
      name: input.fullName,
      customerId: resolvedCustomerId,
      patientId: resolvedPatientId,
    },
    deps
  );

  if (resolvedPatientId && resolvedCustomerId) {
    const syncFn = deps.syncExternalPatient ?? triggerPatientExternalSyncSafe;
    await syncFn({
      patientId: resolvedPatientId,
      customerId: resolvedCustomerId,
      fullName: updatedSnapshot.fullName || input.fullName.trim(),
      email: cleanEmail,
      mobile: updatedSnapshot.mobile || normalizedMobile,
      sex: updatedSnapshot.sex ?? undefined,
      dob: updatedSnapshot.dob || undefined,
      country: updatedSnapshot.country || resolvedCountry,
      governorate: updatedSnapshot.governorate || input.governorate || undefined,
      city: updatedSnapshot.city || input.city || undefined,
      addressLine1: updatedSnapshot.addressLine1 || input.addressLine1 || undefined,
      eventType: 'patient.updated',
    });
  }

  return { snapshot: updatedSnapshot, syncReport };
}
