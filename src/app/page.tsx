import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import {
  getPatientProfile,
  getPatientVitalSigns,
  getPatientFiles,
  getPatientInvoices,
  getPatientAppointments,
  getCustomerPurchasedItems,
  getPortalCarePackages,
  resolvePatientByIdentifier,
} from '@/lib/erpnext/services';
import type {
  AppointmentDoc,
  PortalCarePackage,
  PurchasedDigitalProduct,
} from '@/lib/erpnext/types';
import type { Appointment, Encounter } from '@/modules/appointments/types';
import {
  UnifiedPortalApp,
  PatientProfileData,
  VitalSignRecord,
  PatientFileData,
  InvoiceRecord,
  PendingPortalAssessment,
} from '@/components/portal/UnifiedPortalApp';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import type { AppointmentAssessmentDispatch } from '@/modules/assessments/domain/assessment.types';
import { mapPortalAppointmentDoc } from '@/modules/appointments/domain/appointment-duration-snapshot';
import { isUpcomingPortalAppointment } from '@/modules/appointments/domain/portal-appointment-pathway';
import { getClinicToday } from '@/lib/timezone';
import { mapClinicalFilesToPortalItems } from '@/modules/storage/domain/portal-file.mapper';
import { loadCatalogNameMap } from '@/modules/catalog/infrastructure/catalog-name-map';
import { getClinicDefaults, type ClinicDefaults } from '@/modules/admin/clinic-settings';
import { loadPortalInboundTemplates } from '@/modules/communications/application/templates/portal-inbound-templates.service';
import { getPortalProfileSnapshot } from '@/modules/patients/application/portal-profile.service';
import type { PortalProfileSnapshot } from '@/modules/patients/domain/portal-profile.types';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { isStaffRoleId } from '@/config/permissions';
import { isPortalAccountRevoked } from '@/modules/auth/infrastructure/portal-revocation.repo';
import type { PortalLibraryItem } from '@/modules/resources/domain/portal-library.types';
import { resourceEntitlementRepo } from '@/modules/resources/infrastructure/repos/resource-entitlement.repo';
import { erpnextSubscriptionGateway } from '@/modules/subscriptions/infrastructure/erpnext-subscription.gateway';
import { getPatientPendingRequestId } from '@/modules/subscriptions/infrastructure/redis-subscription.repo';
import { calculateSubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription-telemetry';
import type { PlanTier, SubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription.types';

export default async function HomePage() {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;
  let patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string) || '';
  let customerId = (rawUser?.customer_id as string) || (rawUser?.customerId as string) || undefined;
  const isStaff = rawUser?.kind === 'staff' || isStaffRoleId(rawUser?.role as string);

  if (isStaff) {
    redirect('/admin/dashboard');
  }

  if (session?.user) {
    const userId = (rawUser?.id as string) || '';
    const emailLower = (session.user.email || '').trim().toLowerCase();
    const isRevoked = await isPortalAccountRevoked(
      [userId, emailLower, customerId || ''],
      { patientId: patientId || undefined, customerId }
    );
    if (isRevoked) {
      redirect('/login?reason=account_disabled');
    }
  }

  if (session?.user?.email && !patientId) {
    try {
      const resolved = await resolvePatientByIdentifier(session.user.email, { skipCache: true });
      if (resolved.patient?.name) {
        patientId = resolved.patient.name;
      }
      if (!customerId && (resolved.patient?.customer || resolved.customer?.name)) {
        customerId = resolved.patient?.customer || resolved.customer?.name || undefined;
      }
    } catch (err) {
      console.error('[HomePage] Fallback patient identity resolution failed:', err);
    }
  }

  let allCarePackages: PortalCarePackage[] = [];
  let clinicDefaults: ClinicDefaults | null = null;

  try {
    const [carePackagesRes, defaultsRes] = await Promise.all([
      getPortalCarePackages({ lang: 'ar' }).catch((err) => {
        console.error('[HomePage] Care packages fetch error:', err);
        return [] as PortalCarePackage[];
      }),
      getClinicDefaults().catch((err) => {
        console.warn('[HomePage] Clinic defaults fetch warning:', err);
        return null;
      }),
    ]);
    allCarePackages = carePackagesRes;
    clinicDefaults = defaultsRes;
  } catch (err) {
    console.warn('[HomePage] Care packages / defaults fetch warning:', err);
  }

  const clinicToday = getClinicToday();
  let profileData: PatientProfileData | null = null;
  let vitalSignsData: VitalSignRecord[] = [];
  let filesData: PatientFileData[] = [];
  let invoicesData: InvoiceRecord[] = [];
  const appointmentsData: Appointment[] = [];
  const encountersData: Encounter[] = [];
  let purchasedProductsData: PurchasedDigitalProduct[] = [];
  let grantedAssetsData: PortalLibraryItem[] = [];
  let pendingAssessmentData: PendingPortalAssessment | null = null;
  let resolvedPatientCustomerId: string | null = null;
  let patientTierProjection: string | null = null;

  if (patientId) {
    try {
      const [patientProfile, vitals, allFiles, rawAppointments, patientDispatches, catalogNameByCode] =
        await Promise.all([
          getPatientProfile(patientId),
          getPatientVitalSigns(patientId),
          getPatientFiles(patientId),
          getPatientAppointments(patientId).catch((err) => {
            console.warn('[HomePage] Appointments fetch warning:', err);
            return [] as AppointmentDoc[];
          }),
          assessmentDispatchRepository.findByPatientId(patientId).catch((err) => {
            console.warn('[HomePage] Assessment dispatches fetch warning:', err);
            return [] as AppointmentAssessmentDispatch[];
          }),
          loadCatalogNameMap(),
        ]);

      const dispatchByAppointment = new Map(
        patientDispatches.map((d) => [d.appointmentId, d])
      );

      if (rawAppointments && rawAppointments.length > 0) {
        rawAppointments.forEach((item) => {
          if (item.encounter_date || item.clinical_notes) {
            encountersData.push({
              id: item.name,
              patientId: item.patient,
              practitionerName: item.practitioner_name || 'طبيب استشاري',
              encounterDate: item.encounter_date || item.appointment_date || '',
              encounterTime: item.encounter_time || item.appointment_time || '',
              status: item.status === 'Closed' ? 'Closed' : 'Open',
              clinicalNotes: item.clinical_notes || undefined,
              googleMeetLink: item.google_meet_link || undefined,
            });
          } else {
            const matchedDispatch = dispatchByAppointment.get(item.name);
            appointmentsData.push(
              mapPortalAppointmentDoc(item, {
                catalogNameByCode,
                assessmentUrl: matchedDispatch?.assessmentUrl,
                assessmentDispatchStatus: matchedDispatch?.dispatchStatus,
              })
            );
          }
        });
      }

      const openDispatch = patientDispatches.find((d) => {
        if (d.submittedAssessmentId || !d.assessmentUrl) return false;
        const linkedApt = appointmentsData.find((a) => a.id === d.appointmentId);
        return !linkedApt || isUpcomingPortalAppointment(linkedApt, clinicToday);
      });
      if (openDispatch) {
        pendingAssessmentData = {
          appointmentId: openDispatch.appointmentId,
          patientId: openDispatch.patientId,
          patientName: openDispatch.patientName,
          assessmentUrl: openDispatch.assessmentUrl,
          dispatchStatus: openDispatch.dispatchStatus,
          submittedAssessmentId: openDispatch.submittedAssessmentId,
        };
      }

      if (patientProfile) {
        resolvedPatientCustomerId = patientProfile.customer || null;
        patientTierProjection = patientProfile.custom_subscription_tier || null;
        profileData = {
          patientId: patientProfile.name || patientId,
          patientName: patientProfile.patient_name || session?.user?.name || 'المشترك',
          email: patientProfile.email || session?.user?.email || '',
          bloodGroup: patientProfile.blood_group || 'غير محدد',
          country: patientProfile.country || 'Egypt',
          status: patientProfile.status || 'Active',
        };

        if (patientProfile.customer) {
          try {
            const rawInvoices = await getPatientInvoices(patientProfile.customer);
            invoicesData = (rawInvoices || []).map((inv) => ({
              id: inv.name,
              date: inv.posting_date,
              planName: (inv.items && inv.items[0]?.item_name) || 'باقة رعاية إكلينيكية',
              amount: `${inv.grand_total} ${inv.currency || 'EGP'}`,
              status: inv.status === 'Paid' ? 'معتمد ومسدد ✓' : inv.status,
            }));
          } catch (e) {
            console.warn('[HomePage] Invoices fetch warning:', e);
          }
        }
      }

      vitalSignsData = (vitals || []).map((v) => ({
        name: v.name,
        date: v.signs_date || (v.creation ? v.creation.split(' ')[0] : '-'),
        time: v.signs_time || (v.creation ? v.creation.split(' ')[1] : undefined),
        weight: typeof v.weight === 'number' ? v.weight : Number(v.weight) || 0,
        height: typeof v.height === 'number' ? v.height : (v.height ? Number(v.height) : null),
        upperWaist: typeof v.upper_waist === 'number' ? v.upper_waist : (v.upper_waist ? Number(v.upper_waist) : null),
        lowerWaist: typeof v.lower_waist === 'number' ? v.lower_waist : (v.lower_waist ? Number(v.lower_waist) : null),
        bmi: typeof v.bmi === 'number' ? v.bmi : (v.bmi ? Number(v.bmi) : null),
        adherence: 'مسجل ✓',
        notes: v.vital_signs_note || v.nutrition_note || '-',
      }));

      filesData = mapClinicalFilesToPortalItems(allFiles || []);
    } catch (err) {
      console.error('[HomePage] ERPNext fetch error:', err);
    }
  }

  const isCustomer = Boolean(session?.user && !patientId);

  if (!patientId && customerId) {
    try {
      const rawInvoices = await getPatientInvoices(customerId);
      invoicesData = (rawInvoices || []).map((inv) => ({
        id: inv.name,
        date: inv.posting_date,
        planName: (inv.items && inv.items[0]?.item_name) || 'باقة رعاية إكلينيكية',
        amount: `${inv.grand_total} ${inv.currency || 'EGP'}`,
        status: inv.status === 'Paid' ? 'معتمد ومسدد ✓' : inv.status,
      }));
    } catch (e) {
      console.warn('[HomePage] Customer invoices fetch warning:', e);
    }
  }

  let portalProfileData: PortalProfileSnapshot | null = null;
  if (session?.user?.email) {
    try {
      portalProfileData = await getPortalProfileSnapshot({
        email: session.user.email,
        name: session.user.name,
        customerId: customerId || null,
        patientId: patientId || null,
      });
    } catch (err) {
      console.error('[HomePage] Portal profile snapshot fetch error:', err);
    }
  }

  const effectiveCustomerId =
    resolvedPatientCustomerId || customerId || portalProfileData?.customerId || null;
  let subscriptionTelemetryData: SubscriptionTelemetry | null = null;
  let resolvedTier: PlanTier = (patientTierProjection || 'free') as PlanTier;
  if (effectiveCustomerId || patientId) {
    try {
      const [customerSub, pendingRequestId] = await Promise.all([
        effectiveCustomerId
          ? erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(effectiveCustomerId)
          : Promise.resolve(null),
        patientId ? getPatientPendingRequestId(patientId) : Promise.resolve(null),
      ]);

      resolvedTier = (
        customerSub && customerSub.tier !== 'free'
          ? customerSub.tier
          : patientTierProjection || 'free'
      ) as PlanTier;

      subscriptionTelemetryData = calculateSubscriptionTelemetry({
        tier: resolvedTier,
        startDate: customerSub?.startDate ?? null,
        expiresAt: customerSub?.expiresAt ?? null,
        erpnextStatus: customerSub?.erpnextStatus ?? null,
        isPendingReview: Boolean(pendingRequestId),
      });
    } catch (err) {
      console.warn(
        `[HomePage] Subscription telemetry fetch warning (customerId=${effectiveCustomerId ?? 'none'}, patientId=${patientId || 'none'}):`,
        err
      );
    }
  }

  // Fetch Customer library items AFTER resolving authoritative Subscription tier (Rule #14)
  if (session?.user && effectiveCustomerId) {
    const [purchasedRes, grantedRes] = await Promise.allSettled([
      getCustomerPurchasedItems(effectiveCustomerId, resolvedTier),
      resourceEntitlementRepo.listActiveForCustomer(
        getRequiredDefaultTenantId(),
        effectiveCustomerId,
        clinicToday
      ),
    ]);

    if (purchasedRes.status === 'fulfilled') {
      purchasedProductsData = purchasedRes.value;
    } else {
      console.error(
        `[HomePage] Failed to load ERPNext purchased/assigned items for customer="${effectiveCustomerId}":`,
        purchasedRes.reason
      );
    }

    if (grantedRes.status === 'fulfilled') {
      grantedAssetsData = grantedRes.value.map(({ entitlement, asset }) => ({
        id: entitlement.id,
        resourceId: asset.id,
        source: 'registered_asset',
        accessType: 'admin_grant',
        titleAr: asset.titleAr,
        titleEn: asset.titleEn,
        descriptionAr: asset.descriptionAr ?? null,
        descriptionEn: asset.descriptionEn ?? null,
        coverImageUrl: null,
        date: entitlement.grantedAt.slice(0, 10),
        allowDownload: entitlement.allowDownload,
        deliveryMode: asset.deliveryMode,
        resourceKind: asset.resourceKind,
      }));
    } else {
      console.error(
        `[HomePage] Failed to load granted registered_asset entitlements for customer="${effectiveCustomerId}":`,
        grantedRes.reason
      );
    }
  }

  const portalTemplates = await loadPortalInboundTemplates().catch(() => ({}));

  return (
    <UnifiedPortalApp
      sessionUser={session?.user || null}
      isCustomer={isCustomer}
      customerId={customerId}
      profile={profileData}
      portalProfile={portalProfileData}
      subscriptionTelemetry={subscriptionTelemetryData}
      vitalSigns={vitalSignsData}
      patientFiles={filesData}
      invoices={invoicesData}
      appointments={appointmentsData}
      encounters={encountersData}
      purchasedProducts={purchasedProductsData}
      grantedAssets={grantedAssetsData}
      carePackages={allCarePackages}
      pendingAssessment={pendingAssessmentData}
      clinicToday={clinicToday}
      clinicWhatsapp={clinicDefaults?.clinicProfile?.whatsapp}
      clinicEmail={clinicDefaults?.clinicProfile?.supportEmail || clinicDefaults?.clinicProfile?.email}
      portalTemplates={portalTemplates}
      practitioners={clinicDefaults?.activePractitioners.filter((p) => p.active) ?? []}
    />
  );
}
