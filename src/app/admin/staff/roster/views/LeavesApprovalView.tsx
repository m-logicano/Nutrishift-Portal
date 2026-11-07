'use client';

import React, { useState, useTransition } from 'react';
import { Calendar, Check, X, Plus, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { reviewLeaveApplicationAction } from '@/modules/roster/application/leave.action';
import { LeaveRequestModal } from '@/components/admin/roster/LeaveRequestModal';
import type { LeaveApplication, LeaveType } from '@/modules/roster/domain/roster.types';

interface LeavesApprovalViewProps {
  initialApplications: LeaveApplication[];
  availableLeaveTypes: LeaveType[];
  currentUserId: string;
  currentUserName: string;
}

export function LeavesApprovalView({
  initialApplications,
  availableLeaveTypes,
  currentUserId,
  currentUserName,
}: LeavesApprovalViewProps) {
  const [applications, setApplications] = useState<LeaveApplication[]>(initialApplications);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleReview = (applicationId: string, action: 'approve' | 'reject') => {
    startTransition(async () => {
      const res = await reviewLeaveApplicationAction({ applicationId, action });
      if (res.success) {
        setApplications((prev) =>
          prev.map((app) =>
            app.id === applicationId
              ? { ...app, status: action === 'approve' ? 'approved' : 'rejected' }
              : app
          )
        );
      } else {
        alert(res.error || 'حدث خطأ أثناء معالجة الطلب');
      }
    });
  };

  const pendingCount = applications.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-4" dir="rtl">
      {/* Action Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-purple-200 text-purple-700 bg-purple-50">
            {pendingCount} طلبات بانتظار الاعتماد
          </Badge>
        </div>

        <Button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 h-8 px-3"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{ROSTER_COPY_AR.leaves.requestLeave}</span>
        </Button>
      </div>

      {/* Applications Table */}
      {applications.length === 0 ? (
        <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
          <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-slate-700">لا توجد طلبات إجازة مسجلة حالياً</h4>
          <p className="text-xs text-slate-500 mt-1 mb-3">
            يمكن لأي موظف أو طبيب تقديم طلب إجازة عبر الضغط على زر طلب إجازة جديدة
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">الموظف / الطبيب</th>
                  <th className="py-3 px-4 font-semibold">نوع الإجازة</th>
                  <th className="py-3 px-4 font-semibold">الفترة الزمنية</th>
                  <th className="py-3 px-4 font-semibold">المدة</th>
                  <th className="py-3 px-4 font-semibold">المبرر / السبب</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                  <th className="py-3 px-4 font-semibold text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-purple-50 text-purple-700 flex items-center justify-center font-bold text-[11px]">
                          {app.employeeName.slice(0, 1) || <User className="w-3.5 h-3.5" />}
                        </div>
                        <div>
                          <span className="font-bold text-slate-800 block">{app.employeeName}</span>
                          <span className="text-[10px] text-slate-400 font-mono">{app.employeeId}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4 font-medium text-slate-800">
                      {app.leaveTypeName}
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-mono text-slate-600 block">{app.fromDate}</span>
                      <span className="text-[11px] text-slate-400">إلى {app.toDate}</span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-800">{app.totalDays}</span> يوم
                      {app.isHalfDay && (
                        <span className="text-[10px] text-purple-600 block">نصف يوم</span>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-xs truncate text-slate-600" title={app.reason}>
                      {app.reason}
                    </td>

                    <td className="py-3 px-4">
                      <Badge
                        variant="outline"
                        className={`text-[11px] px-2 py-0.5 ${
                          app.status === 'approved'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : app.status === 'rejected'
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        {ROSTER_COPY_AR.leaves.status[app.status]}
                      </Badge>
                    </td>

                    <td className="py-3 px-4">
                      {app.status === 'pending' ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleReview(app.id, 'approve')}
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
                            onClick={() => handleReview(app.id, 'reject')}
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

      {/* Request Modal */}
      <LeaveRequestModal
        employeeId={currentUserId}
        employeeName={currentUserName}
        availableLeaveTypes={availableLeaveTypes}
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onRequestSubmitted={() => window.location.reload()}
      />
    </div>
  );
}
