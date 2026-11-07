'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import {
  StaffUserItem,
  assignStaffRoleAction,
} from '@/modules/auth/application/staff-roles.action';
import { startImpersonationAction } from '@/actions/impersonation';
import { ROLE_LABELS } from '@/copy/settings';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Eye,
  Shield,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Search,
  X,
} from 'lucide-react';

interface StaffRoleManagerProps {
  initialStaff: StaffUserItem[];
}

export function StaffRoleManager({ initialStaff }: StaffRoleManagerProps) {
  const router = useRouter();
  const [staffList, setStaffList] = useState<StaffUserItem[]>(initialStaff);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStaff, setSelectedStaff] = useState<StaffUserItem | null>(null);
  const [editingRole, setEditingRole] = useState<string>('receptionist');
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const filtered = staffList.filter(
    (s) =>
      s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleStartImpersonate = (member: StaffUserItem) => {
    startTransition(async () => {
      const res = await startImpersonationAction({
        targetRole: member.roleId,
        targetUserId: member.userId,
        targetUserName: member.fullName,
      });

      if (res.success) {
        router.refresh();
        router.push('/admin/dashboard');
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل في بدء وضع المحاكاة',
        });
      }
    });
  };

  const handleSaveRoleAssignment = () => {
    if (!selectedStaff) return;

    startTransition(async () => {
      const res = await assignStaffRoleAction({
        userId: selectedStaff.userId,
        roleId: editingRole,
        customGranted: selectedStaff.customGranted,
        customRevoked: selectedStaff.customRevoked,
      });

      if (res.success) {
        setStaffList((prev) =>
          prev.map((s) => (s.userId === selectedStaff.userId ? { ...s, roleId: editingRole } : s))
        );
        setSelectedStaff(null);
        setFeedback({
          type: 'success',
          message: `تم تحديث دور الموظف [${selectedStaff.fullName}] بنجاح`,
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل في حفظ التعديلات',
        });
      }
    });
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Top Search & Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم أو البريد الإلكتروني..."
            className="w-full pl-3 pr-9 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition"
          />
        </div>

        <div className="text-xs text-slate-500 font-medium">
          إجمالي أعضاء الطاقم: <span className="font-bold text-slate-900">{filtered.length}</span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Staff Roster Cards Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="py-3 px-4">عضو الطاقم</th>
                <th className="py-3 px-4">الدور الوظيفي الحالي</th>
                <th className="py-3 px-4">الحالة</th>
                <th className="py-3 px-4 text-left">إجراءات الإدارة والمحاكاة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((member) => {
                const roleMeta = ROLE_LABELS[member.roleId] || { title: member.roleId };
                const isAdmin = member.roleId === 'admin';

                return (
                  <tr key={member.userId} className="hover:bg-slate-50/50 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{member.fullName}</div>
                      <div className="text-[11px] text-slate-400 font-mono" dir="ltr">
                        {member.email}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge
                        variant={isAdmin ? 'gold' : 'secondary'}
                        className="text-[11px] px-2 py-0.5 font-bold"
                      >
                        {roleMeta.title}
                      </Badge>
                      {member.customGranted.length > 0 && (
                        <span className="text-[10px] text-emerald-600 mr-2 font-semibold">
                          +{member.customGranted.length} استثناء
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-emerald-700">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="font-semibold text-[11px]">نشط</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-left">
                      <div className="flex items-center justify-end gap-2">
                        {/* Quick Impersonation Button */}
                        {!isAdmin && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleStartImpersonate(member)}
                            className="text-xs gap-1.5 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900"
                            title={`معاينة المنظومة بصلاحية ${roleMeta.title}`}
                          >
                            <Eye className="w-3.5 h-3.5 text-amber-600" />
                            <span>معاينة كـ ({roleMeta.title.split(' ')[0]})</span>
                          </Button>
                        )}

                        {/* Edit Role Button */}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => {
                            setSelectedStaff(member);
                            setEditingRole(member.roleId);
                          }}
                          className="text-xs gap-1.5 text-purple-700 hover:bg-purple-50 hover:text-purple-900"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span>تعديل الدور</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Role Dialog */}
      <Dialog.Root open={!!selectedStaff} onOpenChange={(open: boolean) => !open && setSelectedStaff(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 animate-in fade-in" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-2xl p-6 shadow-xl z-50 border border-slate-200" dir="rtl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <Dialog.Title className="text-base font-bold flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-purple-600" />
                <span>تعديل الدور الوظيفي للموظف</span>
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <Dialog.Description className="text-xs text-slate-500 mt-2">
              تحديد الدور الوظيفي المسند لـ <span className="font-bold text-slate-800">{selectedStaff?.fullName}</span>
            </Dialog.Description>

            <div className="space-y-4 py-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">الدور الوظيفي المعتمد:</label>
                <select
                  value={editingRole}
                  onChange={(e) => setEditingRole(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 bg-slate-50 p-2.5 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                >
                  {Object.entries(ROLE_LABELS).map(([rId, meta]) => (
                    <option key={rId} value={rId}>
                      {meta.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedStaff(null)}
                className="text-xs"
              >
                إلغاء
              </Button>
              <Button
                type="button"
                onClick={handleSaveRoleAssignment}
                disabled={isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
              >
                {isPending ? 'جاري الحفظ...' : 'حفظ وتطبيق الدور'}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
