import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getHolidayListsAction } from '@/modules/roster/application/holiday.action';
import { HolidayListsView } from '@/components/admin/roster/HolidayListsView';

export const metadata = {
  title: 'العطلات الرسمية وقوائم الإجازات | نيوتري شيفت',
  description: 'إدارة وتعيين العطلات الرسمية المصرية واستيراد الأعياد والمناسبات لطاقم العيادة',
};

export default async function HolidaysSettingsPage() {
  await requirePermission('admin:settings:staff_roles');

  const res = await getHolidayListsAction();
  const lists = res.success && res.lists ? res.lists : [];

  return <HolidayListsView initialLists={lists} />;
}
