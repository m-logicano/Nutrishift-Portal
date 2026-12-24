import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { LoginView } from '@/views/auth/LoginView';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  readonly searchParams?: Promise<{ reason?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [defaults, resolvedSearch] = await Promise.all([
    getClinicDefaults(),
    searchParams ? searchParams : Promise.resolve<{ reason?: string }>({}),
  ]);

  return (
    <LoginView
      clinicWhatsapp={defaults.clinicProfile?.whatsapp}
      reason={resolvedSearch.reason}
    />
  );
}
