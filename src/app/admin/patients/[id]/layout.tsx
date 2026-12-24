import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Mail,
  MapPin,
  Phone,
  Stethoscope,
  User,
} from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { getActiveImpersonationSession } from '@/modules/auth/application/impersonation.service';
import {
  hasPermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { getPatientProfile } from '@/lib/erpnext/services';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import {
  computeClinicalFlags,
  computePatientAge,
  computeSubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import {
  PatientIdCopyChip,
  PatientProfileHeaderActions,
} from '@/components/admin/patients/PatientProfileHeaderActions';
import { PatientProfileRefreshButton } from '@/components/admin/patients/PatientProfileRefreshButton';
import { Card } from '@/components/ui/card';

interface LayoutProps {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}

function formatSexLabel(
  sex: string | null | undefined,
  sexLabels: PatientProfileCopy['header']['sexLabels']
): string | null {
  const normalized = (sex ?? '').trim().toLowerCase();
  if (normalized === 'male') return sexLabels.male;
  if (normalized === 'female') return sexLabels.female;
  if (normalized) return sexLabels.other;
  return null;
}

function getMonogram(displayName: string): string | null {
  const trimmed = displayName.trim();
  return trimmed.length > 0 ? trimmed.charAt(0).toUpperCase() : null;
}

/**
 * Shared Server Layout fetching only patient profile header metadata and rendering
 * the executive Nutrishift hero card, allergy alert strip, and nested App Router navigation.
 */
export default async function AdminPatientDetailLayout({
  children,
  params,
}: LayoutProps): Promise<React.ReactElement> {
  const [staff, { locale, dir }, impersonation, { id }] = await Promise.all([
    requireStaff(),
    resolveAdminLocale(),
    getActiveImpersonationSession(),
    params,
  ]);
  const patientId = decodeURIComponent(id);
  const isImpersonating = Boolean(impersonation);
  const [profile, permContext] = await Promise.all([
    getPatientProfile(patientId),
    resolveEffectivePermissions(
      isImpersonating ? impersonation?.assumedUserId || '' : staff.userId || staff.email,
      isImpersonating ? impersonation?.assumedRole || staff.staffRole : staff.staffRole,
      isImpersonating,
      isImpersonating ? undefined : staff.email
    ),
  ]);
  const canDeactivatePatient = hasPermission(permContext, 'clinical:patients:deactivate');

  if (!profile) {
    notFound();
  }

  const copy = getPatientProfileCopy(locale);
  const displayName = profile.patient_name || profile.name;
  const monogram = getMonogram(displayName);
  const customerSubscription = profile.customer
    ? await erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)
    : null;
  const tier =
    customerSubscription?.tier ?? PATIENT_PROFILE_CONFIG.subscription.freeTierKey;
  const rawStatus = (profile.status ?? '').trim();
  const isActive = rawStatus.toLowerCase() === 'active';
  const statusLabel = rawStatus
    ? isActive
      ? copy.header.activeClinicStatus
      : rawStatus
    : copy.header.statusNotRecorded;
  const age = computePatientAge(profile.dob);
  const sexLabel = formatSexLabel(profile.sex, copy.header.sexLabels);
  const subSnapshot = computeSubscriptionExpirySnapshot(
    tier,
    customerSubscription?.expiresAt ?? null
  );
  const clinicalFlags = computeClinicalFlags(profile);
  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  return (
    <div dir={dir} className="space-y-4">
      <div>
        <Link
          href={PATIENT_PROFILE_CONFIG.routes.patientsDirectory}
          className="inline-flex items-center gap-1.5 text-xs text-[#1C3B2B] hover:text-emerald-700 font-bold transition"
        >
          <BackChevron className="w-4 h-4" />
          <span>{copy.navigation.backToDirectory}</span>
        </Link>
      </div>

      <Card className="bg-white border-slate-200/90 shadow-sm rounded-2xl overflow-hidden">
        {/* Executive Nutrishift Clinical Hero */}
        <div className="relative bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#0F241A] px-5 py-4 lg:px-6 lg:py-4.5 text-white overflow-hidden">
          <div className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[#C59B48]/15 blur-3xl pointer-events-none" />
          <div className="absolute -right-12 -bottom-16 h-48 w-48 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

          <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#C59B48] to-[#9E7830] ring-3 ring-white/10 flex items-center justify-center text-[#12251B] text-xl font-black shadow-md shrink-0">
                {monogram ?? <User className="w-6 h-6" />}
              </div>

              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <h1 className="text-2xl font-black text-white tracking-tight leading-tight">
                    {displayName}
                  </h1>
                  <SubscriptionStatusBadge
                    tier={tier}
                    status={subSnapshot.isExpired ? 'expired' : undefined}
                    daysRemaining={subSnapshot.daysRemaining ?? undefined}
                    isExpiringSoon={subSnapshot.isExpiringSoon}
                    size="md"
                    locale={locale}
                  />
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full font-bold border leading-none ${
                      isActive
                        ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30'
                        : 'bg-white/10 text-slate-200 border-white/20'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isActive ? 'bg-emerald-400' : 'bg-slate-400'
                      }`}
                    />
                    <span>{statusLabel}</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-emerald-100/90">
                  <PatientIdCopyChip patientId={profile.name} locale={locale} />
                  {age !== null && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-semibold leading-none">
                      {copy.header.ageYears(age)}
                    </span>
                  )}
                  {sexLabel && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 font-semibold leading-none">
                      {sexLabel}
                    </span>
                  )}
                  {profile.customer && (
                    <>
                      <span aria-hidden="true" className="text-emerald-300/40 select-none">
                        •
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-emerald-200/90">
                        <span>{copy.header.customerCodeLabel}:</span>
                        <span className="font-semibold text-white/95">{profile.customer}</span>
                      </span>
                    </>
                  )}
                  {profile.creation && (
                    <>
                      <span aria-hidden="true" className="text-emerald-300/40 select-none">
                        •
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-emerald-200/90">
                        <span>{copy.header.registeredSinceLabel}:</span>
                        <span className="font-mono font-semibold text-white/95">
                          {formatDateDDMMYYYY(profile.creation)}
                        </span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <PatientProfileHeaderActions
              patientId={profile.name}
              patientName={displayName}
              patientEmail={profile.email}
              customFamilyRole={profile.custom_family_role}
              mobile={profile.mobile}
              tier={tier}
              staffRole={staff.staffRole}
              profile={profile}
              canDeactivatePatient={canDeactivatePatient}
              locale={locale}
            />
          </div>
        </div>

        {/* Gold Hairline Accent Divider */}
        <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48]/70 via-[#E7C67A]/50 to-transparent" />

        {/* Essential Contact & Primary Care Strip + Refresh Action */}
        <div className="flex flex-col xl:flex-row xl:items-stretch bg-white text-xs">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-100">
            <div className="px-4 py-2.5 lg:px-5 lg:py-2.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#1C3B2B] shrink-0">
                <Phone className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold text-slate-500">{copy.header.contactBar.phone}</div>
                <div className="font-mono font-bold text-slate-900 truncate" dir="ltr">
                  {profile.mobile || copy.header.contactBar.notRecorded}
                </div>
              </div>
            </div>

            <div className="px-4 py-2.5 lg:px-5 lg:py-2.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#1C3B2B] shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold text-slate-500">{copy.header.contactBar.email}</div>
                <div className="font-semibold text-slate-900 truncate" title={profile.email ?? undefined}>
                  {profile.email || copy.header.contactBar.notRecorded}
                </div>
              </div>
            </div>

            <div className="px-4 py-2.5 lg:px-5 lg:py-2.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-800 shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold text-slate-500">{copy.header.contactBar.country}</div>
                <div className="font-semibold text-slate-900 truncate">
                  {profile.country || copy.header.contactBar.notRecorded}
                </div>
              </div>
            </div>

            <div className="px-4 py-2.5 lg:px-5 lg:py-2.5 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-700 shrink-0">
                {profile.primary_healthcare_practitioner ? (
                  <Stethoscope className="w-4 h-4" />
                ) : (
                  <HeartPulse className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {copy.header.contactBar.bloodAndPractitioner}
                </div>
                <div className="font-semibold text-slate-900 truncate">
                  <span>{profile.blood_group || copy.header.contactBar.notRecorded}</span>
                  {profile.primary_healthcare_practitioner && (
                    <span className="text-slate-500 font-medium">
                      {' '}
                      • {profile.primary_healthcare_practitioner}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="px-3.5 py-2 border-t xl:border-t-0 xl:border-s border-slate-100 bg-slate-50/40 flex items-center justify-end xl:justify-center shrink-0">
            <PatientProfileRefreshButton patientId={profile.name} locale={locale} />
          </div>
        </div>
      </Card>

      {/* Persistent Clinical Allergy Safety Alert Banner */}
      {clinicalFlags.hasAllergies && clinicalFlags.allergiesText && (
        <div
          role="alert"
          data-testid="patient-allergy-banner"
          className="rounded-2xl border border-rose-200 bg-rose-50/90 px-5 py-3.5 flex items-start gap-3 shadow-2xs"
        >
          <div className="w-8 h-8 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0 mt-0.5">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="space-y-0.5 text-xs">
            <div className="font-extrabold text-rose-900 flex flex-wrap items-center gap-2">
              <span>{copy.header.allergyBanner.title}</span>
              <span className="font-medium text-rose-700">{copy.header.allergyBanner.subtitle}</span>
            </div>
            <p className="text-rose-950 font-semibold leading-relaxed">
              {clinicalFlags.allergiesText}
            </p>
          </div>
        </div>
      )}

      <div>{children}</div>
    </div>
  );
}
