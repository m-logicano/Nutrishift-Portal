import { redirect } from 'next/navigation';
import { CARE_CONFIG } from '@/config/care';

export default function OnlineCareRootPage() {
  redirect(CARE_CONFIG.routes.online.sessions);
}
