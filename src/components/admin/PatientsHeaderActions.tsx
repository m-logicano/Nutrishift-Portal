'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Sparkles, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { QuickPatientCreateDialog } from '@/components/admin/QuickPatientCreateDialog';
import type { SelectedPatient } from './PatientSearchCombobox';

export function PatientsHeaderActions() {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<'quick' | 'full'>('full');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleOpenDialog = (mode: 'quick' | 'full') => {
    setDialogMode(mode);
    setDialogOpen(true);
  };

  const handleCreated = (patient: SelectedPatient) => {
    setToastMessage(`تم تسجيل المريض بنجاح: ${patient.patientName} (${patient.patientId})`);
    router.refresh();
    setTimeout(() => {
      setToastMessage(null);
    }, 6000);
  };

  return (
    <>
      <div className="flex items-center gap-2.5">
        {/* Quick Create Button */}
        <Button
          type="button"
          variant="outline"
          onClick={() => handleOpenDialog('quick')}
          className="gap-2 font-bold h-10 px-4 rounded-xl border-slate-300 bg-white text-slate-800 hover:text-emerald-900 hover:border-emerald-600 hover:bg-emerald-50/60 shadow-2xs transition-all cursor-pointer"
          title="تسجيل مريض جديد فوري بالبيانات الأساسية فقط"
        >
          <Sparkles className="w-4 h-4 text-emerald-600 fill-emerald-600/20" />
          <span>تسجيل سريع</span>
        </Button>

        {/* Full Create Patient Button */}
        <Button
          type="button"
          variant="default"
          onClick={() => handleOpenDialog('full')}
          className="gap-2 font-bold h-10 px-4.5 rounded-xl shadow-xs transition-all cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-600"
          title="إضافة ملف مريض شامل مع بيانات العنوان والتأمين"
        >
          <UserPlus className="w-4 h-4" />
          <span>إضافة مريض</span>
        </Button>
      </div>

      {/* Floating Success Toast notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="bg-emerald-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-emerald-700">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold">{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-emerald-200 hover:text-white p-1 ml-1 cursor-pointer text-sm font-bold"
              aria-label="إغلاق التنبيه"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Modal Dialog */}
      <QuickPatientCreateDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onCreated={handleCreated}
        initialMode={dialogMode}
      />
    </>
  );
}
