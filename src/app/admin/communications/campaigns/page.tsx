import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { CampaignsLedgerView } from '@/views/communications/CampaignsLedgerView';

export const dynamic = 'force-dynamic';

export default async function AdminCampaignsPage() {
  await requireStaff();
  await requirePermission('clinical:communications:read');
  const tenantId = getRequiredDefaultTenantId();

  const [campaigns, messageTemplates] = await Promise.all([
    campaignRepo.listCampaigns(tenantId),
    messageTemplateService
      .listTemplates(tenantId, {
        activeOnly: true,
        direction: 'outbound_clinic_to_patient',
      })
      .catch(() => []),
  ]);

  return (
    <div className="w-full max-w-6xl mx-auto py-2">
      <CampaignsLedgerView
        tenantId={tenantId}
        initialCampaigns={campaigns}
        messageTemplates={messageTemplates}
      />
    </div>
  );
}
