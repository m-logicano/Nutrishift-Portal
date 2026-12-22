import { redirect } from 'next/navigation';
import { AI_CONFIG } from '@/config/ai';

export default function AdminAIRootPage() {
  redirect(AI_CONFIG.routes.accounts);
}
