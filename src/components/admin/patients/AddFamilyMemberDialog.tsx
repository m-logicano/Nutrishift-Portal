'use client';

import React, { useState } from 'react';
import { X, UserPlus, Loader2 } from 'lucide-react';
import { registerPatientProfileAction } from '@/modules/patients/application/register-patient-profile.action';
import type { FamilyRole } from '@/modules/patients/domain/patient.types';

interface AddFamilyMemberDialogProps {
  isOpen: boolean;
  onClose: () => void;
  customerId: string;
  customerName: string;
  primaryPatientId?: string;
  onSuccess?: (patientId: string) => void;
}

const FAMILY_ROLES: FamilyRole[] = [
  'Spouse',
  'Child',
  'Parent',
  'Other',
];

export function AddFamilyMemberDialog({
  isOpen,
  onClose,
  customerId,
  customerName,
  primaryPatientId,
  onSuccess,
}: AddFamilyMemberDialogProps) {
  const [patientName, setPatientName] = useState('');
  const [familyRole, setFamilyRole] = useState<FamilyRole>('Spouse');
  const [sex, setSex] = useState<'Male' | 'Female'>('Female');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const res = await registerPatientProfileAction({
        customerId,
        patientName,
        familyRole,
        sex,
        dob: dob || undefined,
        mobile: mobile || undefined,
        primaryPatientId,
        country: 'Egypt',
      });

      if (!res.success) {
        setError(res.error || 'تعذر إضافة فرد العائلة');
      } else {
        if (onSuccess && res.patientId) {
          onSuccess(res.patientId);
        }
        onClose();
      }
    } catch {
      setError('حدث خطأ غير متوقع');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 font-sans text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-blue-400" />
            <h3 className="text-base font-bold text-white">إضافة فرد عائلة جديد</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">الاسم الكامل</label>
            <input
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="مثال: يوسف أحمد"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm focus:border-blue-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">صلة القرابة</label>
              <select
                value={familyRole}
                onChange={(e) => setFamilyRole(e.target.value as FamilyRole)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm focus:border-blue-500 outline-none"
              >
                {FAMILY_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role === 'Spouse' ? 'زوج / زوجة' : role === 'Child' ? 'ابن / ابنة' : role === 'Parent' ? 'والد / والدة' : 'آخر'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">النوع</label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'Male' | 'Female')}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm focus:border-blue-500 outline-none"
              >
                <option value="Female">أنثى</option>
                <option value="Male">ذكر</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">تاريخ الميلاد</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm focus:border-blue-500 outline-none"
              >
              </input>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">رقم الهاتف (اختياري)</label>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="010..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-sm focus:border-blue-500 outline-none"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-2">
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
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center gap-1.5"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>حفظ فرد العائلة</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
