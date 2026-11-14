import React from 'react';
import { Download, FileCheck2 } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateDDMMYYYY } from '@/lib/timezone';

export interface PatientDocumentsGridProps {
  readonly files: readonly ClinicalFile[];
}

/**
 * Reusable clinical files and diet-plan documents grid widget for a single patient.
 */
export function PatientDocumentsGrid({ files }: PatientDocumentsGridProps): React.ReactElement {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
        <CardTitle className="text-base text-slate-900 flex items-center gap-2">
          <FileCheck2 className="w-5 h-5 text-amber-600" />
          الخطط الغذائية والملفات الإكلينيكية
        </CardTitle>
        <Badge variant="gold" className="text-xs">
          إجمالي: {files.length}
        </Badge>
      </CardHeader>

      <CardContent className="pt-4">
        {files.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            لم يتم رفع أي مستندات أو أنظمة غذائية لهذا المريض.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {files.map((file) => (
              <div
                key={file.name}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-semibold text-sm text-slate-900 truncate">
                    {file.file_name}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <Badge variant="gold" className="text-[10px]">
                      {file.file_category || 'مستند عام'}
                    </Badge>
                    {file.creation && <span>{formatDateDDMMYYYY(file.creation)}</span>}
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="icon"
                  asChild
                  className="hover:bg-emerald-600 hover:text-white shrink-0"
                  title="تحميل / معاينة الملف"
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
    </Card>
  );
}
