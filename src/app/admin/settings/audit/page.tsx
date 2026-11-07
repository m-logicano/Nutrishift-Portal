import React from 'react';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { getSecurityAuditLogsAction } from '@/modules/auth/application/staff-roles.action';
import { SecurityAuditViewer } from '@/components/admin/settings/SecurityAuditViewer';
import { History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export const metadata = {
  title: 'سجل العمليات والأمان | نيوتري شيفت',
  description: 'سجل تدقيق أمني دائم للعمليات الإدارية، تعديلات الصلاحيات، وجلسات المحاكاة',
};

export default async function AuditSettingsPage() {
  // Enforce server-level authorization (Fail Loud)
  await requirePermission('admin:settings:audit_logs');

  const res = await getSecurityAuditLogsAction();
  const logs = res.success && res.data ? res.data : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
            <History className="w-4 h-4 text-purple-600" />
            <span>سجل العمليات وتدقيق الأمان</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            سجل غير قابل للتعديل يوثق كل تغيير في سياسات الأدوار، تعيينات الطاقم، وبدء وإغلاق جلسات المحاكاة
          </p>
        </div>
        <Badge variant="outline" className="text-[11px] px-2.5 py-0.5 font-bold border-purple-200 text-purple-700 bg-purple-50">
          Append-Only Audit Log
        </Badge>
      </div>

      <SecurityAuditViewer initialLogs={logs} />
    </div>
  );
}
