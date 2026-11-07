import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getRolePolicies } from '@/modules/auth/infrastructure/role-policy.repo';
import { PrivilegesMatrixTable } from '@/components/admin/settings/PrivilegesMatrixTable';
import { ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export const metadata = {
  title: 'مصفوفة الأدوار والصلاحيات | نيوتري شيفت',
  description: 'إدارة وتخصيص صلاحيات الأدوار الوظيفية لطاقم العيادة',
};

export default async function PrivilegesSettingsPage() {
  // Enforce server-level authorization
  await requirePermission('admin:settings:privileges');

  const policies = await getRolePolicies();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-purple-600" />
            <span>مصفوفة الأدوار والصلاحيات الديناميكية</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            تخصيص الصلاحيات الدقيقة لكل دور وظيفي. تنعكس التغييرات فورياً على واجهة المستخدم وتدقيق العمليات
          </p>
        </div>
        <Badge variant="outline" className="text-[11px] px-2.5 py-0.5 font-bold border-purple-200 text-purple-700 bg-purple-50">
          RBAC Policy Engine
        </Badge>
      </div>

      <PrivilegesMatrixTable initialRegistry={policies} />
    </div>
  );
}
