'use client';

import React, { useState } from 'react';
import { VaultDocument } from '@/modules/admin/document-vault';
import { ApproveDocumentBtn } from '@/components/admin/ApproveDocumentBtn';
import { DocumentPreviewDialog, PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { FileText, Eye, Download, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { STORAGE_COPY } from '@/copy/storage';
import { formatDateDDMMYYYY } from '@/lib/timezone';

interface Props {
  documents: VaultDocument[];
}

export function DocumentsVaultTable({ documents }: Props) {
  const [previewDoc, setPreviewDoc] = useState<PreviewableDocument | null>(null);

  if (documents.length === 0) {
    return (
      <div className="text-center py-16 px-4 space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <FileText className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <p className="font-bold text-slate-700 text-sm">{STORAGE_COPY.ar.emptyVault}</p>
          <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
            يمكنك استخدام النموذج أعلاه لإرفاق أول خطة علاجية أو فحص مخبري وربطه بملف المريض فوراً.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader className="bg-slate-50/70">
            <TableRow className="hover:bg-transparent">
              <TableHead className="text-right py-3.5 pr-6 font-semibold text-xs text-slate-600">
                {STORAGE_COPY.ar.colFileName}
              </TableHead>
              <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                {STORAGE_COPY.ar.colPatientId}
              </TableHead>
              <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                {STORAGE_COPY.ar.colCategory}
              </TableHead>
              <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                {STORAGE_COPY.ar.colStatus}
              </TableHead>
              <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                {STORAGE_COPY.ar.colDate}
              </TableHead>
              <TableHead className="text-left py-3.5 pl-6 font-semibold text-xs text-slate-600">
                {STORAGE_COPY.ar.colActions}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-slate-100">
            {documents.map((doc) => (
              <TableRow key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                <TableCell className="py-4 pr-6">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="font-semibold text-slate-900 text-sm">{doc.fileName}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setPreviewDoc({
                          id: doc.id,
                          fileName: doc.fileName,
                          fileCategory: doc.fileCategory,
                        })
                      }
                      className="h-7 w-7 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-md"
                      title={STORAGE_COPY.ar.actionPreview}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </TableCell>

                <TableCell className="py-4 font-mono text-emerald-700 font-semibold text-xs">
                  {doc.patientId}
                </TableCell>

                <TableCell className="py-4">
                  <Badge variant="outline" className="border-slate-200 text-slate-700 text-xs px-2 py-0.5">
                    {STORAGE_COPY.ar.categories[doc.fileCategory as keyof typeof STORAGE_COPY.ar.categories] ||
                      doc.fileCategory}
                  </Badge>
                </TableCell>

                <TableCell className="py-4">
                  {doc.status === 'approved' ? (
                    <Badge variant="default" className="text-xs px-2.5 py-0.5">
                      {STORAGE_COPY.ar.statuses.approved}
                    </Badge>
                  ) : (
                    <Badge variant="gold" className="text-xs px-2.5 py-0.5">
                      {STORAGE_COPY.ar.statuses.pending_review}
                    </Badge>
                  )}
                </TableCell>

                <TableCell className="py-4 text-xs text-slate-500 font-mono">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{formatDateDDMMYYYY(doc.creation)}</span>
                  </div>
                </TableCell>

                <TableCell className="py-4 pl-6 text-left">
                  <div className="flex items-center justify-end gap-2">
                    {doc.status === 'pending_review' && (
                      <ApproveDocumentBtn documentId={doc.id} patientId={doc.patientId} />
                    )}

                    <Button variant="ghost" size="icon" asChild className="h-7 w-7 text-slate-500 hover:text-emerald-700">
                      <a
                        href={`/api/storage/files/${encodeURIComponent(doc.id)}?action=download`}
                        title={STORAGE_COPY.ar.actionDownload}
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <DocumentPreviewDialog
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        document={previewDoc}
      />
    </>
  );
}
