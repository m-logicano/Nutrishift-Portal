'use client';

import React, { useState } from 'react';
import { X, AlertTriangle, Loader2 } from 'lucide-react';
import { resolveAssessmentConflictAction } from '@/modules/assessments/application/resolve-conflict.action';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

interface ConflictResolutionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  assessmentId: string;
  patientName?: string;
  phone?: string;
  conflictReason?: string;
  onResolved?: () => void;
}

export function ConflictResolutionDialog({
  isOpen,
  onClose,
  assessmentId,
  patientName = '',
  phone = '',
  conflictReason = '',
  onResolved,
}: ConflictResolutionDialogProps) {
  const [action, setAction] = useState<
    'link_existing_patient' | 'create_family_member' | 'create_new_patient' | 'correct_phone_and_retry'
  >('link_existing_patient');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [newPatientName, setNewPatientName] = useState(patientName);
  const [familyRole, setFamilyRole] = useState('Spouse');
  const [staffNotes, setStaffNotes] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleResolve(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await resolveAssessmentConflictAction({
        assessmentId,
        resolutionAction: action,
        selectedPatientId: action === 'link_existing_patient' ? selectedPatientId : undefined,
        targetCustomerName: customerName,
        newPatientName,
        familyRole,
        staffNotes,
      });

      if (!res.success) {
        setError(res.message);
      } else {
        if (onResolved) onResolved();
        onClose();
      }
    } catch {
      setError('حدث خطأ أثناء حفظ الإجراء');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm" dir="rtl">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 font-sans text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">{assessmentsCopyAr.conflict.title}</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs">
          <p className="font-semibold mb-1">سبب التعارض: {conflictReason || 'بيانات غير مؤكدة'}</p>
          <p className="text-slate-400">الاسم الوارد: {patientName || '-'} | الهاتف: {phone || '-'}</p>
        </div>

        <form onSubmit={handleResolve} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">اختر إجراء المعالجة</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAction('link_existing_patient')}
                className={`p-2.5 rounded-lg border text-right transition ${
                  action === 'link_existing_patient'
                    ? 'border-blue-500 bg-blue-500/10 text-white font-bold'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
                }`}
              >
                ربط بمريض حالي
              </button>
              <button
                type="button"
                onClick={() => setAction('create_family_member')}
                className={`p-2.5 rounded-lg border text-right transition ${
                  action === 'create_family_member'
                    ? 'border-blue-500 bg-blue-500/10 text-white font-bold'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
                }`}
              >
                إنشاء فرد عائلة
              </button>
              <button
                type="button"
                onClick={() => setAction('create_new_patient')}
                className={`p-2.5 rounded-lg border text-right transition ${
                  action === 'create_new_patient'
                    ? 'border-blue-500 bg-blue-500/10 text-white font-bold'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
                }`}
              >
                إنشاء مريض جديد
              </button>
              <button
                type="button"
                onClick={() => setAction('correct_phone_and_retry')}
                className={`p-2.5 rounded-lg border text-right transition ${
                  action === 'correct_phone_and_retry'
                    ? 'border-blue-500 bg-blue-500/10 text-white font-bold'
                    : 'border-slate-800 bg-slate-950 text-slate-400'
                }`}
              >
                تصحيح الهاتف
              </button>
            </div>
          </div>

          {action === 'link_existing_patient' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">كود المريض (مثال: PAT-00100)</label>
              <input
                type="text"
                required
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                placeholder="PAT-..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm outline-none focus:border-blue-500"
              />
            </div>
          )}

          {(action === 'create_family_member' || action === 'create_new_patient') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">اسم العميل (حساب الفوترة)</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="CUST-... أو اسم العميل"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">اسم المريض الكامل</label>
                <input
                  type="text"
                  required
                  value={newPatientName}
                  onChange={(e) => setNewPatientName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm outline-none focus:border-blue-500"
                />
              </div>
              {action === 'create_family_member' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">صلة القرابة</label>
                  <select
                    value={familyRole}
                    onChange={(e) => setFamilyRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm outline-none focus:border-blue-500"
                  >
                    <option value="Spouse">زوج / زوجة</option>
                    <option value="Child">ابن / ابنة</option>
                    <option value="Parent">والد / والدة</option>
                    <option value="Other">آخر</option>
                  </select>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">ملاحظات مسؤول العيادة</label>
            <textarea
              rows={2}
              value={staffNotes}
              onChange={(e) => setStaffNotes(e.target.value)}
              placeholder="اكتب ملاحظات التدقيق هنا..."
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs outline-none focus:border-blue-500 resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-slate-400 hover:text-white text-xs font-semibold transition"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1.5"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>تأكيد الإجراء</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
