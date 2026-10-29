'use client';

import React, { useState } from 'react';
import { Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { submitMeasurementAction } from '@/actions/portal';

export function MeasurementForm() {
  const router = useRouter();

  const [weightInput, setWeightInput] = useState('');
  const [waistInput, setWaistInput] = useState('');
  const [glucoseInput, setGlucoseInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightInput) return;

    setLoading(true);
    setErrorMsg('');
    setIsSuccess(false);

    try {
      const formData = new FormData();
      formData.append('weight', weightInput);
      if (waistInput) {
        formData.append('upperWaist', waistInput);
        formData.append('lowerWaist', waistInput);
      }
      if (notesInput) {
        formData.append(
          'notes',
          glucoseInput ? `${notesInput} | سكر: ${glucoseInput} mg/dL` : notesInput
        );
      } else if (glucoseInput) {
        formData.append('notes', `سكر الصائم: ${glucoseInput} mg/dL`);
      }

      const res = await submitMeasurementAction(formData);

      if (res.success) {
        setIsSuccess(true);
        setWeightInput('');
        setWaistInput('');
        setGlucoseInput('');
        setNotesInput('');
        router.refresh();
        setTimeout(() => setIsSuccess(false), 4000);
      } else {
        setErrorMsg(res.error || 'تعذر حفظ القياس في ERPNext. يرجى المحاولة لاحقاً.');
      }
    } catch {
      setErrorMsg('خطأ أثناء إرسال البيانات إلى السجل الطبي.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 rounded-3xl bg-white border border-[#E6EAE7] shadow-sm space-y-5">
      <h3 className="text-base font-black text-[#1C3B2B] flex items-center gap-2 font-cairo">
        <Plus className="w-4 h-4 text-[#C59B48]" />
        <span>تسجيل قياس جديد</span>
      </h3>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5 font-cairo">
            الوزن بالكيلوجرام (مطلوب)
          </label>
          <input
            type="number"
            step="0.1"
            required
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="مثال: 78.5"
            className="w-full px-4 py-2.5 rounded-xl bg-white border-2 border-[#E6EAE7] text-[#1C3B2B] placeholder-[#9CA3AF] text-sm font-semibold font-cairo outline-none focus:border-[#C59B48] focus:ring-2 focus:ring-[#C59B48]/20 transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5 font-cairo">
            محيط الخصر بالسنتيمتر (اختياري)
          </label>
          <input
            type="number"
            step="0.5"
            value={waistInput}
            onChange={(e) => setWaistInput(e.target.value)}
            placeholder="مثال: 86"
            className="w-full px-4 py-2.5 rounded-xl bg-white border-2 border-[#E6EAE7] text-[#1C3B2B] placeholder-[#9CA3AF] text-sm font-semibold font-cairo outline-none focus:border-[#C59B48] focus:ring-2 focus:ring-[#C59B48]/20 transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5 font-cairo">
            سكر الصائم mg/dL (اختياري)
          </label>
          <input
            type="number"
            step="1"
            value={glucoseInput}
            onChange={(e) => setGlucoseInput(e.target.value)}
            placeholder="مثال: 95"
            className="w-full px-4 py-2.5 rounded-xl bg-white border-2 border-[#E6EAE7] text-[#1C3B2B] placeholder-[#9CA3AF] text-sm font-semibold font-cairo outline-none focus:border-[#C59B48] focus:ring-2 focus:ring-[#C59B48]/20 transition-all"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#1C3B2B] mb-1.5 font-cairo">
            ملاحظات أو أعراض للطبيب (اختياري)
          </label>
          <textarea
            rows={2}
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="مثال: التزام كامل بالدايت، تحسن ملحوظ في النشاط"
            className="w-full px-4 py-2.5 rounded-xl bg-white border-2 border-[#E6EAE7] text-[#1C3B2B] placeholder-[#9CA3AF] text-sm font-semibold font-cairo outline-none focus:border-[#C59B48] focus:ring-2 focus:ring-[#C59B48]/20 transition-all resize-none"
          />
        </div>

        {isSuccess && (
          <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-bold font-cairo flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>تم حفظ القياس بنجاح ومزامنته مع سجلك الطبي في ERPNext!</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-xs font-bold font-cairo flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[#DFB96A] via-[#C59B48] to-[#B08530] hover:brightness-105 text-[#0B1911] font-black font-cairo text-sm shadow-md transition-all active:scale-[0.99] disabled:opacity-50 cursor-pointer"
        >
          {loading ? 'جارٍ الحفظ في ERPNext...' : 'حفظ القياس في السجل'}
        </button>
      </form>
    </div>
  );
}
