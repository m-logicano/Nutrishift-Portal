import { Metadata } from 'next';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { PublicBookingWizard } from '@/components/public/PublicBookingWizard';

export const metadata: Metadata = {
  title: 'حجز موعد طبي أونلاين | عيادات نوتري شفت',
  description: 'احجز استشارتك مع نخبة أطباء وأخصائيي التغذية في عيادات نوتري شفت التخصصية بسهولة ومباشرة أونلاين.',
};

export default async function PublicBookingPage() {
  const defaults = await getClinicDefaults();

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100/60 py-6 sm:py-12">
      <PublicBookingWizard defaults={defaults} locale="ar" />
    </main>
  );
}
