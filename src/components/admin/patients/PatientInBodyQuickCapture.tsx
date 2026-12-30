'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Scale, Upload } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import { Button } from '@/components/ui/button';
import { PatientInBodyCaptureModal } from './inbody/PatientInBodyCaptureModal';

export interface PatientInBodyQuickCaptureProps {
  readonly patientId: string;
  readonly appointmentId?: string | null;
  readonly locale: AdminUiLocale;
  readonly serviceCode?: string;
}

/**
 * Modern InBody Action Header Bar (Clean Architecture & DRY).
 * Replaces the monolithic legacy H30 4-reading form with a clean, responsive
 * action trigger that opens the unified dynamic multi-device capture modal.
 */
export function PatientInBodyQuickCapture({
  patientId,
  appointmentId = null,
  locale,
}: PatientInBodyQuickCaptureProps): React.ReactElement {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const copy = getDiagnosticsCopy(locale);
  const qCopy = copy.patientInBody.quickCapture;
  const cCopy = copy.patientInBody.captureModal;

  return (
    <div className="rounded-xl border border-stone-200/90 bg-gradient-to-r from-stone-50 via-white to-stone-50 p-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-[#1C3B2B]/10 p-2.5 text-[#1C3B2B] shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-stone-900">{qCopy.title}</h3>
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 border border-emerald-200">
                {qCopy.supportedDevicesBadge}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
              {qCopy.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <Button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="h-9 bg-[#1C3B2B] hover:bg-[#163023] text-white gap-2 text-xs font-semibold shadow-xs px-4 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <Upload className="w-3.5 h-3.5" />
            <span>{cCopy.openModalButton}</span>
          </Button>
        </div>
      </div>

      <PatientInBodyCaptureModal
        patientId={patientId}
        appointmentId={appointmentId}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          router.refresh();
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent(PATIENT_PROFILE_CONFIG.events.refreshRequested, {
                detail: { patientId },
              })
            );
          }
        }}
        locale={locale}
      />
    </div>
  );
}
