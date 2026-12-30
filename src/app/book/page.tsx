import { Metadata } from 'next';
import { auth } from '@/auth';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { loadPortalInboundTemplates } from '@/modules/communications/application/templates/portal-inbound-templates.service';
import { getPatientProfile, resolvePatientByIdentifier } from '@/lib/erpnext/services';
import { getPortalProfileSnapshot } from '@/modules/patients/application/portal-profile.service';
import { isStaffRoleId } from '@/config/permissions';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { PortalBookingView } from '@/views/portal/PortalBookingView';

export const metadata: Metadata = {
  title: 'حجز موعد طبي أونلاين | عيادات نوتري شفت',
  description: 'احجز استشارتك مع نخبة أطباء وأخصائيي التغذية في عيادات نوتري شفت التخصصية بسهولة ومباشرة أونلاين.',
};

interface BookPageProps {
  searchParams: Promise<{
    doctor?: string;
    service?: string;
    date?: string;
  }>;
}

export default async function PublicBookingPage({ searchParams }: BookPageProps) {
  const [session, defaults, resolvedParams, portalTemplates] = await Promise.all([
    auth(),
    getClinicDefaults(),
    searchParams,
    loadPortalInboundTemplates().catch(() => ({})),
  ]);

  const rawUser = session?.user as Record<string, unknown> | undefined;
  let patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string) || '';
  let customerId = (rawUser?.customer_id as string) || (rawUser?.customerId as string) || undefined;
  const isStaff = rawUser?.kind === 'staff' || isStaffRoleId(rawUser?.role as string);

  if (session?.user?.email && !patientId && !isStaff) {
    try {
      const resolved = await resolvePatientByIdentifier(session.user.email, { skipCache: true });
      if (resolved.patient?.name) {
        patientId = resolved.patient.name;
      }
      if (!customerId && (resolved.patient?.customer || resolved.customer?.name)) {
        customerId = resolved.patient?.customer || resolved.customer?.name || undefined;
      }
    } catch (err) {
      console.error('[PublicBookingPage] Fallback patient identity resolution failed:', err);
    }
  }

  const isCustomer = Boolean(session?.user && !patientId && !isStaff);

  let patientProfile = null;
  if (session?.user?.email) {
    try {
      const snapshot = await getPortalProfileSnapshot({
        email: session.user.email,
        name: session.user.name,
        customerId: customerId || null,
        patientId: patientId || null,
      });
      patientProfile = {
        patientId: snapshot.patientId || patientId,
        patientName: snapshot.fullName || session.user.name || '',
        phone: snapshot.mobile || '',
        email: snapshot.email || session.user.email || '',
        sex: (snapshot.sex === 'Male' ? 'Male' : 'Female') as 'Female' | 'Male',
      };
    } catch (err) {
      console.warn('[PublicBookingPage] Could not pre-fetch portal profile snapshot:', err);
    }
  } else if (patientId) {
    try {
      const profile = await getPatientProfile(patientId);
      if (profile) {
        patientProfile = {
          patientId: profile.name || patientId,
          patientName: profile.patient_name || session?.user?.name || '',
          phone: profile.mobile || '',
          email: profile.email || session?.user?.email || '',
          sex: (profile.sex === 'Male' ? 'Male' : 'Female') as 'Female' | 'Male',
        };
      }
    } catch (err) {
      console.warn('[PublicBookingPage] Could not pre-fetch patient profile:', err);
    }
  }

  return (
    <div className="home-template gh-viewport min-h-screen flex flex-col justify-between bg-[#F9F8F6]">
      <Header
        user={session?.user || null}
        activeTab="book"
        clinicWhatsapp={defaults.clinicProfile?.whatsapp}
        portalTemplates={portalTemplates}
      />
      <main className="gh-main grow pt-6 pb-24 sm:pt-10 lg:pb-10">
        <div className="gh-portal-container">
          <PortalBookingView
            defaults={defaults}
            sessionUser={session?.user || null}
            isCustomer={isCustomer}
            customerId={customerId}
            patientProfile={patientProfile}
            initialParams={{
              doctor: resolvedParams?.doctor,
              service: resolvedParams?.service,
              date: resolvedParams?.date,
            }}
            portalTemplates={portalTemplates}
            locale="ar"
          />
        </div>
      </main>
      <Footer
        clinicWhatsapp={defaults.clinicProfile?.whatsapp}
        clinicPhone={defaults.clinicProfile?.phone}
        clinicEmail={defaults.clinicProfile?.supportEmail || defaults.clinicProfile?.email}
        portalTemplates={portalTemplates}
      />
    </div>
  );
}
