import { redirect } from 'next/navigation';
import { CARE_CONFIG } from '@/config/care';

export default function ClinicCareRootPage() {
  redirect(CARE_CONFIG.routes.clinic.sessions);
}
