'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, FileCheck2, FileUp, Info, RotateCcw } from 'lucide-react';
import { updateDocumentCategoryAction } from '@/actions/storage';
import type { AdminUiLocale } from '@/config/locale';
import { STORAGE_CONFIG, type DocumentCategory, type PhotoInputMode } from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { DocumentPreviewDialog, type PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PatientDocumentUploadDialog } from './PatientDocumentUploadDialog';
import { FollowUpPhotosSection } from './documents/FollowUpPhotosSection';
import { PatientDocumentCard } from './documents/PatientDocumentCard';
import { PatientDocumentsToolbar } from './documents/PatientDocumentsToolbar';
import {
  computeCategoryCounts,
  filterAndSortPatientDocuments,
  INITIAL_DOCUMENTS_FILTERS,
  partitionPatientDocuments,
  type PatientDocumentsFilterState,
} from './documents/document-view-helpers';

export interface PatientDocumentsGridProps {
  readonly files: readonly ClinicalFile[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly patientName?: string;
  readonly onDocumentsChanged?: () => void;
}

/**
 * Reusable clinical files and diet-plan documents workspace for a single patient.
 * Supports multi-file upload, inline categorization, search, filtering, preview, and review.
 */
export function PatientDocumentsGrid({
  files,
  locale,
  patientId,
  patientName,
  onDocumentsChanged,
}: PatientDocumentsGridProps): React.ReactElement {
  const router = useRouter();
  const copy = getPatientProfileCopy(locale).subRoutes.documents;

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadInitialCategory, setUploadInitialCategory] = useState<DocumentCategory>(
    STORAGE_CONFIG.DEFAULTS.CATEGORY
  );
  const [uploadInitialMode, setUploadInitialMode] = useState<PhotoInputMode>('upload');
  const [previewDoc, setPreviewDoc] = useState<PreviewableDocument | null>(null);
  const [filters, setFilters] = useState<PatientDocumentsFilterState>(INITIAL_DOCUMENTS_FILTERS);
  const [updatingFileId, setUpdatingFileId] = useState<string | null>(null);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  const { clinicalDocuments, followUpPhotos } = useMemo(
    () => partitionPatientDocuments(files),
    [files]
  );
  const categoryCounts = useMemo(
    () => computeCategoryCounts(clinicalDocuments),
    [clinicalDocuments]
  );
  const filteredFiles = useMemo(
    () => filterAndSortPatientDocuments(clinicalDocuments, filters),
    [clinicalDocuments, filters]
  );

  const openUploadDialog = (
    initialCategory: DocumentCategory,
    initialMode: PhotoInputMode = 'upload'
  ): void => {
    setUploadInitialCategory(initialCategory);
    setUploadInitialMode(initialMode);
    setIsUploadOpen(true);
  };

  const notifyRefresh = (): void => {
    if (onDocumentsChanged) {
      onDocumentsChanged();
      return;
    }
    router.refresh();
  };

  const handleCategoryChange = async (
    file: ClinicalFile,
    nextCategory: DocumentCategory
  ): Promise<void> => {
    if (!patientId || file.file_category === nextCategory) return;
    setCategoryError(null);
    setUpdatingFileId(file.name);

    try {
      const res = await updateDocumentCategoryAction(
        file.name,
        patientId,
        nextCategory,
        file.file_category ?? undefined
      );
      if (res.success) {
        notifyRefresh();
      } else {
        setCategoryError(res.error || copy.categoryUpdateFailed);
      }
    } catch (err: unknown) {
      setCategoryError(err instanceof Error ? err.message : copy.categoryUpdateFailed);
    } finally {
      setUpdatingFileId(null);
    }
  };

  const showLimitNotice = files.length >= STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT;

  return (
    <div className="space-y-5">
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
                size="sm"
                onClick={() => openUploadDialog(STORAGE_CONFIG.DEFAULTS.CATEGORY)}
                className="h-8 px-3.5 gap-1.5 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white rounded-xl cursor-pointer shadow-2xs"
              >
                <FileUp className="w-3.5 h-3.5 text-[#E7C67A]" />
                <span>{copy.uploadButton}</span>
              </Button>
            )}
            <Badge variant="gold" className="text-xs font-mono font-bold">
              {copy.countBadge(clinicalDocuments.length)}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4">
          {categoryError && (
            <div
              role="alert"
              className="p-3 rounded-xl text-xs font-semibold flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{categoryError}</span>
            </div>
          )}

          {showLimitNotice && (
            <div className="p-3 rounded-xl text-xs flex items-center gap-2 bg-amber-50/80 border border-amber-200 text-amber-900">
              <Info className="w-4 h-4 shrink-0 text-amber-700" />
              <span>{copy.limitNotice(STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT)}</span>
            </div>
          )}

          {clinicalDocuments.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
                <FileCheck2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.emptyDescription}</p>
              {patientId && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openUploadDialog(STORAGE_CONFIG.DEFAULTS.CATEGORY)}
                  className="h-8 px-4 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white inline-flex items-center gap-1.5 rounded-xl cursor-pointer mt-1"
                >
                  <FileUp className="w-3.5 h-3.5 text-[#E7C67A]" />
                  <span>{copy.emptyCta}</span>
                </Button>
              )}
            </div>
          ) : (
            <>
              <PatientDocumentsToolbar
                filters={filters}
                categoryCounts={categoryCounts}
                totalCount={clinicalDocuments.length}
                filteredCount={filteredFiles.length}
                locale={locale}
                onFiltersChange={setFilters}
                onResetFilters={() => setFilters(INITIAL_DOCUMENTS_FILTERS)}
              />

              {filteredFiles.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2.5 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
                  <h3 className="text-sm font-bold text-slate-800">{copy.noFilterResultsTitle}</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    {copy.noFilterResultsDescription}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFilters(INITIAL_DOCUMENTS_FILTERS)}
                    className="h-8 px-3.5 text-xs font-bold border-slate-300 text-[#1C3B2B] gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{copy.clearFilters}</span>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredFiles.map((file) => (
                    <PatientDocumentCard
                      key={file.name}
                      file={file}
                      locale={locale}
                      patientId={patientId}
                      isUpdatingCategory={updatingFileId === file.name}
                      onCategoryChange={(target, cat) => void handleCategoryChange(target, cat)}
                      onPreview={setPreviewDoc}
                      onApprovedOrRejected={notifyRefresh}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <FollowUpPhotosSection
        photos={followUpPhotos}
        locale={locale}
        patientId={patientId}
        updatingFileId={updatingFileId}
        onUploadPhoto={() => openUploadDialog('Follow-up Personal Photos', 'upload')}
        onTakePhoto={() => openUploadDialog('Follow-up Personal Photos', 'camera')}
        onCategoryChange={(target, cat) => void handleCategoryChange(target, cat)}
        onPreview={setPreviewDoc}
        onApprovedOrRejected={notifyRefresh}
      />

      {patientId && (
        <PatientDocumentUploadDialog
          patientId={patientId}
          patientName={patientName}
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onSuccess={notifyRefresh}
          initialCategory={uploadInitialCategory}
          initialInputMode={uploadInitialMode}
          locale={locale}
        />
      )}

      <DocumentPreviewDialog
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        document={previewDoc}
        locale={locale}
      />
    </div>
  );
}
