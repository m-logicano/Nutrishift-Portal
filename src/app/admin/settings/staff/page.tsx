import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getStaffMembersAction } from '@/modules/auth/application/staff-roles.action';
import { StaffRoleManager } from '@/components/admin/settings/StaffRoleManager';
import { Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export const metadata = {
  title: 'إدارة الطاقم والأدوار | نيوتري شيفت',
  description: 'إدارة وتعيين الأدوار الوظيفية لطاقم العيادة والاستثناءات الفردية والمحاكاة',
};

export default async function StaffSettingsPage() {
  // Enforce server-level authorization (Fail Loud)
  await requirePermission('admin:settings:staff_roles');

  const res = await getStaffMembersAction();
  const staff = res.success && res.data ? res.data : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-4 h-4 text-purple-600" />
            <span>إدارة طاقم العيادة والأدوار الوظيفية</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تعيين الأدوار الوظيفية لأعضاء الطاقم، ضبط الاستثناءات الخاصة، وبدء وضع المعاينة والمحاكاة
          </p>
        </div>
        <Badge variant="outline" className="text-[11px] px-2.5 py-0.5 font-bold border-purple-200 text-purple-700 bg-purple-50">
          Staff Roster & Assignments
        </Badge>
      </div>

      <StaffRoleManager initialStaff={staff} />
    </div>
  );
}
