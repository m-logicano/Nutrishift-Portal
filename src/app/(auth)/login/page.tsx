import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { loadPortalInboundTemplates } from '@/modules/communications/application/templates/portal-inbound-templates.service';
import { LoginView } from '@/views/auth/LoginView';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  readonly searchParams?: Promise<{ reason?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [defaults, resolvedSearch, portalTemplates] = await Promise.all([
    getClinicDefaults(),
    searchParams ? searchParams : Promise.resolve<{ reason?: string }>({}),
    loadPortalInboundTemplates().catch(() => ({})),
  ]);

  return (
    <LoginView
      clinicWhatsapp={defaults.clinicProfile?.whatsapp}
      portalTemplates={portalTemplates}
      reason={resolvedSearch.reason}
    />
  );
}
