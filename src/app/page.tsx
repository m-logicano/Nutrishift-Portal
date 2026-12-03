import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import {
  getPatientProfile,
  getPatientVitalSigns,
  getPatientFiles,
  getPatientInvoices,
  getPatientAppointments,
  getStoreProducts,
  getCustomerPurchasedItems,
  getPortalCarePackages,
} from '@/lib/erpnext/services';
import type {
  AppointmentDoc,
  PortalCarePackage,
  PublicStoreProduct,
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
import { loadCatalogNameMap } from '@/modules/catalog/infrastructure/catalog-name-map';
import { getClinicDefaults, type ClinicDefaults } from '@/modules/admin/clinic-settings';
import { getPortalProfileSnapshot } from '@/modules/patients/application/portal-profile.service';
import type { PortalProfileSnapshot } from '@/modules/patients/domain/portal-profile.types';

export default async function HomePage() {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;
  const patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string) || '';
  const isStaff = rawUser?.kind === 'staff' || ['admin', 'receptionist', 'dietitian'].includes(rawUser?.role as string);

  if (isStaff) {
    redirect('/admin/dashboard');
  }

  let allStoreProducts: PublicStoreProduct[] = [];
  let allCarePackages: PortalCarePackage[] = [];
  let clinicDefaults: ClinicDefaults | null = null;

  try {
    const [storeRes, carePackagesRes, defaultsRes] = await Promise.all([
      getStoreProducts(),
      getPortalCarePackages({ lang: 'ar' }).catch((err) => {
        console.error('[HomePage] Care packages fetch error:', err);
        return [] as PortalCarePackage[];
      }),
      getClinicDefaults().catch((err) => {
        console.warn('[HomePage] Clinic defaults fetch warning:', err);
        return null;
      }),
    ]);
    allStoreProducts = storeRes;
    allCarePackages = carePackagesRes;
    clinicDefaults = defaultsRes;
  } catch (err) {
    console.warn('[HomePage] Store products fetch warning:', err);
  }

  let profileData: PatientProfileData | null = null;
  let vitalSignsData: VitalSignRecord[] = [];
  let filesData: PatientFileData[] = [];
  let invoicesData: InvoiceRecord[] = [];
  const appointmentsData: Appointment[] = [];
  const encountersData: Encounter[] = [];
  let purchasedProductsData: PurchasedDigitalProduct[] = [];
  let pendingAssessmentData: PendingPortalAssessment | null = null;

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

      const openDispatch = patientDispatches.find(
        (d) => !d.submittedAssessmentId && Boolean(d.assessmentUrl)
      );
      if (openDispatch) {
        const linkedApt = appointmentsData.find((a) => a.id === openDispatch.appointmentId);
        if (!linkedApt || (linkedApt.status !== 'Cancelled' && linkedApt.status !== 'Closed')) {
          pendingAssessmentData = {
            appointmentId: openDispatch.appointmentId,
            patientId: openDispatch.patientId,
            patientName: openDispatch.patientName,
            assessmentUrl: openDispatch.assessmentUrl,
            dispatchStatus: openDispatch.dispatchStatus,
            submittedAssessmentId: openDispatch.submittedAssessmentId,
          };
        }
      }

      if (patientProfile) {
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
            const [rawInvoices, purchasedItems] = await Promise.all([
              getPatientInvoices(patientProfile.customer),
              getCustomerPurchasedItems(patientProfile.customer, patientProfile.custom_subscription_tier),
            ]);
            purchasedProductsData = purchasedItems;
            invoicesData = (rawInvoices || []).map((inv) => ({
              id: inv.name,
              date: inv.posting_date,
              planName: (inv.items && inv.items[0]?.item_name) || 'باقة رعاية إكلينيكية',
              amount: `${inv.grand_total} ${inv.currency || 'EGP'}`,
              status: inv.status === 'Paid' ? 'معتمد ومسدد ✓' : inv.status,
            }));
          } catch (e) {
            console.warn('[HomePage] Invoices / Purchased items fetch warning:', e);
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

      filesData = (allFiles || []).map((f) => ({
        name: f.name,
        file_name: f.file_name,
        file_url: `/api/storage/files/${encodeURIComponent(f.name)}?action=view`,
        category: f.file_category === 'Diet Plan' || f.file_name.toLowerCase().includes('diet') || f.file_name.toLowerCase().includes('nutrition')
          ? 'diet_plan'
          : 'other',
        attached_to_name: f.attached_to_name || undefined,
        creation: f.creation ? f.creation.split(' ')[0] : undefined,
      }));
    } catch (err) {
      console.error('[HomePage] ERPNext fetch error:', err);
    }
  }

  const isCustomer = Boolean(session?.user && (!patientId || rawUser?.kind === 'customer'));
  const customerId = (rawUser?.customer_id as string) || (rawUser?.customerId as string) || undefined;

  if (!patientId && customerId) {
    try {
      const [rawInvoices, purchasedItems] = await Promise.all([
        getPatientInvoices(customerId),
        getCustomerPurchasedItems(customerId),
      ]);
      purchasedProductsData = purchasedItems;
      invoicesData = (rawInvoices || []).map((inv) => ({
        id: inv.name,
        date: inv.posting_date,
        planName: (inv.items && inv.items[0]?.item_name) || 'باقة رعاية إكلينيكية',
        amount: `${inv.grand_total} ${inv.currency || 'EGP'}`,
        status: inv.status === 'Paid' ? 'معتمد ومسدد ✓' : inv.status,
      }));
    } catch (e) {
      console.warn('[HomePage] Customer invoices / purchased items fetch warning:', e);
    }
  }

  const purchasedCodes = new Set(purchasedProductsData.map((p) => p.itemCode));
  const availableStoreProducts = allStoreProducts.filter(
    (p) => !purchasedCodes.has(p.itemCode) && !purchasedCodes.has(p.id)
  );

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

  return (
    <UnifiedPortalApp
      sessionUser={session?.user || null}
      isCustomer={isCustomer}
      customerId={customerId}
      profile={profileData}
      portalProfile={portalProfileData}
      vitalSigns={vitalSignsData}
      patientFiles={filesData}
      invoices={invoicesData}
      appointments={appointmentsData}
      encounters={encountersData}
      purchasedProducts={purchasedProductsData}
      storeProducts={availableStoreProducts}
      carePackages={allCarePackages}
      pendingAssessment={pendingAssessmentData}
      clinicWhatsapp={clinicDefaults?.clinicProfile?.whatsapp}
      clinicEmail={clinicDefaults?.clinicProfile?.supportEmail || clinicDefaults?.clinicProfile?.email}
    />
  );
}
