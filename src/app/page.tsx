import { auth } from '@/auth';
import {
  getPatientProfile,
  getPatientVitalSigns,
  getPatientFiles,
  getPatientInvoices,
} from '@/lib/erpnext/services';
import {
  UnifiedPortalApp,
  PatientProfileData,
  VitalSignRecord,
  PatientFileData,
  InvoiceRecord,
} from '@/components/portal/UnifiedPortalApp';

export default async function HomePage() {
  const session = await auth();
  const rawUser = session?.user as Record<string, unknown> | undefined;
  const patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string) || '';

  let profileData: PatientProfileData | null = null;
  let vitalSignsData: VitalSignRecord[] = [];
  let filesData: PatientFileData[] = [];
  let invoicesData: InvoiceRecord[] = [];

  if (patientId) {
    try {
      const [patientProfile, vitals, allFiles] = await Promise.all([
        getPatientProfile(patientId),
        getPatientVitalSigns(patientId),
        getPatientFiles(patientId),
      ]);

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
        date: v.signs_date || (v.creation ? v.creation.split(' ')[0] : '2026-10-25'),
        time: v.signs_time || (v.creation ? v.creation.split(' ')[1] : undefined),
        weight: typeof v.weight === 'number' ? v.weight : Number(v.weight) || 0,
        height: typeof v.height === 'number' ? v.height : (v.height ? Number(v.height) : null),
        upperWaist: typeof v.upper_waist === 'number' ? v.upper_waist : (v.upper_waist ? Number(v.upper_waist) : null),
        lowerWaist: typeof v.lower_waist === 'number' ? v.lower_waist : (v.lower_waist ? Number(v.lower_waist) : null),
        bmi: typeof v.bmi === 'number' ? v.bmi : (v.bmi ? Number(v.bmi) : null),
        adherence: 'مسجل ✓',
        notes: v.vital_signs_note || v.nutrition_note || '-',
      }));

      const baseUrl = process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
      filesData = (allFiles || []).map((f) => ({
        name: f.name,
        file_name: f.file_name,
        file_url: f.file_url.startsWith('http') ? f.file_url : `${baseUrl}${f.file_url}`,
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

  return (
    <UnifiedPortalApp
      sessionUser={session?.user || null}
      profile={profileData}
      vitalSigns={vitalSignsData}
      patientFiles={filesData}
      invoices={invoicesData}
    />
  );
}
