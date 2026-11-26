'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, FileCheck2, UploadCloud } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { PatientInBodyCaptureModal } from './inbody/PatientInBodyCaptureModal';

export interface PatientDocumentsGridProps {
  readonly files: readonly ClinicalFile[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
}

/**
 * Reusable clinical files and diet-plan documents grid widget for a single patient.
 */
export function PatientDocumentsGrid({
  files,
  locale,
  patientId,
}: PatientDocumentsGridProps): React.ReactElement {
  const router = useRouter();
  const [isInBodyModalOpen, setIsInBodyModalOpen] = useState(false);
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const diagCopy = getDiagnosticsCopy(locale);

  return (
    <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-700 shrink-0">
            <FileCheck2 className="w-4 h-4" />
          </div>
          <CardTitle className="text-sm font-extrabold text-slate-900">{copy.title}</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          {patientId && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsInBodyModalOpen(true)}
              className="h-8 gap-1.5 text-xs font-semibold text-[#1C3B2B] border-[#1C3B2B]/30 hover:bg-[#1C3B2B] hover:text-white"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{diagCopy.patientInBody.captureModal.openModalButton}</span>
            </Button>
          )}
          <Badge variant="gold" className="text-xs font-mono font-bold">
            {copy.countBadge(files.length)}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-5">
        {files.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
            <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.emptyDescription}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {files.map((file) => (
              <div
                key={file.name}
                className="p-4 rounded-xl bg-[#F9F8F6] hover:bg-white border border-slate-200/80 hover:border-emerald-300/80 transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="font-bold text-sm text-slate-900 truncate" title={file.file_name}>
                    {file.file_name}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <Badge variant="gold" className="text-[10px]">
                      {file.file_category || copy.defaultCategory}
                    </Badge>
                    {file.creation && (
                      <span className="font-mono">{formatDateDDMMYYYY(file.creation)}</span>
                    )}
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="icon"
                  asChild
                  className="bg-white border border-slate-200 hover:bg-[#1C3B2B] hover:text-white hover:border-[#1C3B2B] shrink-0 transition"
                  title={copy.previewTooltip}
                >
                  <a
                    href={`${DIAGNOSTICS_CONFIG.routes.storageFileProxy(file.name)}?action=view`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {patientId && (
        <PatientInBodyCaptureModal
          patientId={patientId}
          isOpen={isInBodyModalOpen}
          onClose={() => setIsInBodyModalOpen(false)}
          onSuccess={() => router.refresh()}
          locale={locale}
        />
      )}
    </Card>
  );
}
