import { cookies } from 'next/headers';
import type { AiCopyLocale } from '@/copy/ai';
import type { TenantOption } from '@/components/ai/AIAccountFormDialog';
import { tenantRepository } from '@/modules/tenants/infrastructure/tenant.repo';

export async function resolveAdminAiLocale(): Promise<AiCopyLocale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get('NEXT_LOCALE')?.value || cookieStore.get('NS_LOCALE')?.value || 'eg';
  return raw.toLowerCase() === 'en' ? 'en' : 'ar';
}

export async function loadTenantOptions(currentTenantId: string): Promise<readonly TenantOption[]> {
  const active = await tenantRepository.listActive();
  const options: TenantOption[] = active.map((t) => ({ id: t.id, name: t.name }));
  if (!options.some((t) => t.id === currentTenantId)) {
    options.unshift({ id: currentTenantId, name: currentTenantId });
  }
  return options;
}
