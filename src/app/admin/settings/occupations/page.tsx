import React from 'react';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { listOccupations } from '@/modules/occupations/application/occupation.service';
import { OccupationsManagementView } from './views/OccupationsManagementView';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'إدارة المهن وألقاب المخاطبة | Nutrishift Clinic Portal',
  description: 'إدارة قائمة المهن وتخصيص ألقاب المخاطبة الرسمية لكل مهنة في رسائل التقييم والتواصل',
};

export default async function OccupationsSettingsPage() {
  await requirePermission('admin:settings:general');
  const tenantId = getRequiredDefaultTenantId();
  const initialItems = await listOccupations(tenantId);

  return <OccupationsManagementView initialItems={initialItems} />;
}
