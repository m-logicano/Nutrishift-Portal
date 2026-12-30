import { redirect } from 'next/navigation';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';

export default function LegacyResourcesTemplatesRedirectPage() {
  redirect(MESSAGE_TEMPLATES_CONFIG.routes.catalog);
}
