import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { LoginView } from '@/views/auth/LoginView';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const defaults = await getClinicDefaults();

  return <LoginView clinicWhatsapp={defaults.clinicProfile?.whatsapp} />;
}
