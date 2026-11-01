'use client';

import React, { useState, useTransition } from 'react';
import { uploadDocumentAction } from '@/actions/admin';
import { FileUp, CheckCircle, AlertCircle, Loader2, ChevronDown, CheckCircle2, Clock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { PatientSearchCombobox, type SelectedPatient } from '@/components/admin/PatientSearchCombobox';

interface Props {
  categories: string[];
}

export function UploadDocumentForm({ categories }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);
  const [patientId, setPatientId] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Diet Plan');
  const [status, setStatus] = useState<'approved' | 'pending_review'>('approved');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const resolvedPatientId = selectedPatient?.patientId || patientId.trim();
    if (!resolvedPatientId || !fileName.trim() || !fileUrl.trim()) {
      setFeedback({ type: 'error', message: 'يرجى اختيار المريض، اسم الملف، ورابط المستند.' });
      return;
    }

    startTransition(async () => {
      const res = await uploadDocumentAction({
        patientId: resolvedPatientId,
        fileName: fileName.trim(),
        fileUrl: fileUrl.trim(),
        category,
        status,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: `تم رفع وإرفاق المستند بنجاح للمريض (${resolvedPatientId}) كـ [${category}]!`,
        });
        setSelectedPatient(null);
        setPatientId('');
        setFileName('');
        setFileUrl('');
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'حدث خطأ أثناء رفع المستند.',
        });
      }
    });
  };

  return (
    <Card className="bg-white border-slate-200/90 shadow-xs">
      <CardHeader className="border-b border-slate-100 p-6 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center shrink-0">
            <FileUp className="w-5 h-5" />
          </div>
          <div>
            <CardTitle className="text-lg text-slate-900 leading-snug">
              إيداع / إرفاق خطة غذائية أو مستند للمريض
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 mt-1 leading-relaxed">
              يتم ربط الملف مباشرة بملف المريض في ERPNext وإشعار المريض إذا كانت الحالة معتمدة.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-6 pt-6 space-y-6">
        {feedback && (
          <div
            className={`p-4 rounded-xl text-sm flex items-center gap-3 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
            )}
            <span className="leading-relaxed">{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Row 1: Patient ID & Category */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <PatientSearchCombobox
                selectedPatient={selectedPatient}
                onSelect={(p) => {
                  setSelectedPatient(p);
                  setPatientId(p?.patientId || '');
                }}
                label="المريض (اسم أو رقم الهاتف أو كود PAT) *"
                placeholder="ابحث بالاسم أو رقم الهاتف أو PAT-XXXXX..."
                required
                allowCreate={false}
                showSelectedBadge={true}
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 leading-normal">
                تصنيف المستند *
              </label>
              <div className="relative">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 pr-3.5 pl-10 rounded-xl bg-white border border-slate-300 text-slate-900 text-sm focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all cursor-pointer shadow-xs appearance-none font-sans"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Row 2: File Name & File URL */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 leading-normal">
                اسم المستند / الخطة *
              </label>
              <Input
                type="text"
                required
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="مثال: خطة_الكيتو_العلاجية_أسبوع_1.pdf"
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 leading-normal">
                رابط المستند (PDF / File URL) *
              </label>
              <Input
                type="url"
                required
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://... أو رابط من سحابة التخزين"
                className="h-11"
              />
            </div>
          </div>

          {/* Row 3: Status Selection as Generously Padded Medical Option Cards */}
          <div className="space-y-2.5 pt-1">
            <label className="block text-xs font-semibold text-slate-700 leading-normal">
              حالة الاعتماد والإشعار *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label
                className={cn(
                  'flex items-start gap-3.5 p-4 rounded-xl border text-xs cursor-pointer transition-all select-none',
                  status === 'approved'
                    ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 font-medium ring-1 ring-emerald-500/30 shadow-xs'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/80 text-slate-700'
                )}
              >
                <input
                  type="radio"
                  name="docStatus"
                  checked={status === 'approved'}
                  onChange={() => setStatus('approved')}
                  className="accent-emerald-600 w-4 h-4 mt-0.5"
                />
                <div className="space-y-1">
                  <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <span>اعتماد فوري</span>
                    <Badge variant="default" className="text-[10px] px-1.5 py-0">
                      نشط للمريض
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 font-normal leading-relaxed">
                    يظهر للمريض فوراً على بوابته مع إرسال إشعار ترحيبي برابط الخطة.
                  </p>
                </div>
              </label>

              <label
                className={cn(
                  'flex items-start gap-3.5 p-4 rounded-xl border text-xs cursor-pointer transition-all select-none',
                  status === 'pending_review'
                    ? 'border-amber-500 bg-amber-50/70 text-amber-950 font-medium ring-1 ring-amber-500/30 shadow-xs'
                    : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/80 text-slate-700'
                )}
              >
                <input
                  type="radio"
                  name="docStatus"
                  checked={status === 'pending_review'}
                  onChange={() => setStatus('pending_review')}
                  className="accent-amber-600 w-4 h-4 mt-0.5"
                />
                <div className="space-y-1">
                  <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                    <span>بانتظار مراجعة الأخصائي</span>
                    <Badge variant="gold" className="text-[10px] px-1.5 py-0">
                      قيد التدقيق
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 font-normal leading-relaxed">
                    يُحفظ كمسودة بالخزينة لحين الاعتماد والمطابقة من الفريق الطبي.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Row 4: Submit Button with Distinct Action Divider */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
            <Button
              type="submit"
              variant="default"
              disabled={isPending}
              className="gap-2.5 font-bold px-8 h-11 text-xs shadow-xs"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري الإيداع والربط...</span>
                </>
              ) : (
                <>
                  <FileUp className="w-4 h-4" />
                  <span>إيداع المستند بالخزينة</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
