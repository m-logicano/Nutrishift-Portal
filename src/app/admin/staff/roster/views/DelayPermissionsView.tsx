'use client';

import React, { useState, useTransition } from 'react';
import { Clock, Check, X, Plus, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { reviewDelayPermissionAction } from '@/modules/roster/application/delay-permission.action';
import { DelayPermissionModal } from '@/components/admin/roster/DelayPermissionModal';
import type { DelayPermission } from '@/modules/roster/domain/roster.types';

interface DelayPermissionsViewProps {
  initialPermissions: DelayPermission[];
  currentUserId: string;
  currentUserName: string;
}

export function DelayPermissionsView({
  initialPermissions,
  currentUserId,
  currentUserName,
}: DelayPermissionsViewProps) {
  const [permissions, setPermissions] = useState<DelayPermission[]>(initialPermissions);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleReview = (
    permissionId: string,
    staffId: string,
    date: string,
    action: 'approve' | 'reject'
  ) => {
    startTransition(async () => {
      const res = await reviewDelayPermissionAction({
        permissionId,
        staffId,
        date,
        action,
      });

      if (res.success) {
        setPermissions((prev) =>
          prev.map((p) =>
            p.id === permissionId
              ? { ...p, status: action === 'approve' ? 'approved' : 'rejected' }
              : p
          )
        );
      } else {
        alert(res.error || 'حدث خطأ أثناء معالجة الإذن');
      }
    });
  };

  const pendingCount = permissions.filter((p) => p.status === 'pending').length;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Top bar */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="text-xs px-2.5 py-0.5 border-amber-200 text-amber-800 bg-amber-50"
          >
            {pendingCount} أذونات بانتظار الاعتماد
          </Badge>
        </div>

        <Button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-amber-600 hover:bg-amber-700 text-white text-xs gap-1.5 h-8 px-3"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{ROSTER_COPY_AR.delays.requestDelay}</span>
        </Button>
      </div>

      {/* Permissions list */}
      {permissions.length === 0 ? (
        <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
          <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-slate-700">لا توجد طلبات إذن تأخير أو انصراف مسجلة</h4>
          <p className="text-xs text-slate-500 mt-1 mb-3">
            يمكن لأعضاء الطاقم والأطباء طلب إذن تأخير مسبق لتعديل توقيتات الحضور وطابور الانتظار
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">الموظف / الطبيب</th>
                  <th className="py-3 px-4 font-semibold">نوع الإذن</th>
                  <th className="py-3 px-4 font-semibold">التاريخ</th>
                  <th className="py-3 px-4 font-semibold">التوقيت المتوقع</th>
                  <th className="py-3 px-4 font-semibold">المبرر / العذر</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                  <th className="py-3 px-4 font-semibold text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {permissions.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-[11px]">
                          {p.employeeName.slice(0, 1) || <User className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800 block">{p.employeeName}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{p.employeeId}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          p.type === 'late_entry'
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-blue-50 border-blue-200 text-blue-800'
                        }`}
                      >
                        {ROSTER_COPY_AR.delays.type[p.type]}
                      </Badge>
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-600">{p.date}</td>

                    <td className="py-3 px-4 font-mono font-bold text-slate-800">{p.expectedTime}</td>

                    <td className="py-3 px-4 max-w-xs truncate text-slate-600" title={p.reason}>
                      {p.reason}
                    </td>

                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={`text-[11px] px-2 py-0.5 ${
                          p.status === 'approved'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        {ROSTER_COPY_AR.delays.status[p.status]}
                      </Badge>
                    </td>

                    <td className="py-3 px-4">
                      {p.status === 'pending' ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleReview(p.id, p.employeeId, p.date, 'approve')}
                            className="h-7 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>اعتماد</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleReview(p.id, p.employeeId, p.date, 'reject')}
                            className="h-7 px-2.5 border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] gap-1"
                          >
                            <X className="w-3 h-3" />
                            <span>رفض</span>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400 text-center block">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      <DelayPermissionModal
        employeeId={currentUserId}
        employeeName={currentUserName}
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onRequestSubmitted={() => window.location.reload()}
      />
    </div>
  );
}
