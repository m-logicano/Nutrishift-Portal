import { getRequiredDefaultTenantId } from '@/config/communications';
import type { SystemTemplateKey } from '@/config/message-templates';
import { messageTemplateService } from './message-template.service';

export interface PortalInboundTemplateEntry {
  readonly bodyAr: string;
  readonly bodyEn: string;
  readonly version: number;
}

export type PortalInboundTemplatesMap = Partial<
  Record<SystemTemplateKey, PortalInboundTemplateEntry>
>;

/**
 * Loads all active `inbound_patient_to_clinic` message templates in a single server read
 * for SSR injection into Portal, Public Booking, Header, Footer, and Login views
 * (eliminating client waterfalls and hardcoded `wa.me` strings).
 */
export async function loadPortalInboundTemplates(
  tenantId?: string
): Promise<PortalInboundTemplatesMap> {
  const resolvedTenantId = tenantId?.trim() || getRequiredDefaultTenantId();
  const templates = await messageTemplateService.listTemplates(resolvedTenantId, {
    activeOnly: true,
    direction: 'inbound_patient_to_clinic',
  });

  const map: PortalInboundTemplatesMap = {};
  for (const tpl of templates) {
    if (!tpl.templateKey) continue;
    map[tpl.templateKey as SystemTemplateKey] = {
      bodyAr: tpl.bodyAr,
      bodyEn: tpl.bodyEn,
      version: tpl.version,
    };
  }
  return map;
}
