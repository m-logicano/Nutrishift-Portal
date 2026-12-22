import React from 'react';
import { notFound } from 'next/navigation';
import { requireStaff } from '@/lib/auth/guards';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { getPatientProfile } from '@/lib/erpnext/services';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';
import {
  PATIENT_PROFILE_CONFIG,
  PATIENT_PROFILE_SECTIONS,
  type PatientProfileSectionKey,
} from '@/config/patient-profile';
import {
  computeClinicalFlags,
  computePatientAge,
  computeSubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import { PatientProfileWorkspace } from '@/views/admin/patients/PatientProfileWorkspace';

// Matches STORAGE_CONFIG.ERPNEXT.ROUTE_MAX_DURATION_SECONDS (Next.js requires a static literal)
export const maxDuration = 240;

interface PageProps {
  readonly params: Promise<{ id: string }>;
  readonly searchParams?: Promise<{ section?: string }>;
}

function resolveInitialSection(raw?: string): PatientProfileSectionKey {
  if (raw && (PATIENT_PROFILE_SECTIONS as readonly string[]).includes(raw)) {
    return raw as PatientProfileSectionKey;
  }
  return PATIENT_PROFILE_CONFIG.defaultSection;
}

/**
 * Single-Patient Clinical Dossier entry page.
 * Renders "البيانات" immediately on first paint while PatientProfileWorkspace silently
 * warms the remaining 7 sections in parallel for 0ms instant tab switching.
 */
export default async function AdminPatientProfilePage({
  params,
  searchParams,
}: PageProps): Promise<React.ReactElement> {
  const [, { locale }, { id }, resolvedSearch] = await Promise.all([
    requireStaff(),
    resolveAdminLocale(),
    params,
    searchParams ? searchParams : Promise.resolve<{ section?: string }>({}),
  ]);
  const patientId = decodeURIComponent(id);
  const profile = await getPatientProfile(patientId);

  if (!profile) {
    notFound();
  }

  const customerSubscription = profile.customer
    ? await erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)
    : null;
  const tier =
    customerSubscription?.tier ?? PATIENT_PROFILE_CONFIG.subscription.freeTierKey;

  const age = computePatientAge(profile.dob);
  const subscriptionSnapshot = computeSubscriptionExpirySnapshot(
    tier,
    customerSubscription?.expiresAt ?? null
  );
  const clinicalFlags = computeClinicalFlags(profile);
  const initialSection = resolveInitialSection(resolvedSearch?.section);

  return (
    <PatientProfileWorkspace
      profile={profile}
      age={age}
      subscriptionSnapshot={subscriptionSnapshot}
      clinicalFlags={clinicalFlags}
      initialSection={initialSection}
      locale={locale}
    />
  );
}
