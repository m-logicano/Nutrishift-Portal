'use client';

import React, { useMemo } from 'react';
import { FileImage, FileText, FileUp } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  isPatientSelfServiceCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
} from '@/config/storage';
import { getStorageCopy, type StorageCopyLocale } from '@/copy/storage';
import type { PortalTranslations } from '@/lib/i18n/dictionaries';
import type { PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import type {
  PatientFileData,
  PortalFileCategory,
} from '@/modules/storage/domain/portal-file.mapper';

export type PortalFilesFilterKey =
  | 'all'
  | Exclude<PortalFileCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>;

const CLINICAL_DOCUMENT_CATEGORIES = STORAGE_CONFIG.CATEGORIES.filter(
  (cat) => !isImageOnlyDocumentCategory(cat)
) as readonly Exclude<DocumentCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>[];

export interface PortalClinicalFilesCardProps {
  readonly files: readonly PatientFileData[];
  readonly activeFilter: PortalFilesFilterKey;
  readonly onFilterChange: (next: PortalFilesFilterKey) => void;
  readonly t: PortalTranslations;
  readonly locale: AdminUiLocale;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onOpenUpload: (initialCategory: DocumentCategory) => void;
}

const CATEGORY_TAB_TEST_IDS: Readonly<
  Record<Exclude<DocumentCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>, string>
> = {
  'Diet Plan': 'tab-files-diet-plan',
  'Lab Test / InBody': 'tab-files-lab-test-inbody',
  'Radiology & Scans': 'tab-files-radiology-scans',
  Prescription: 'tab-files-prescription',
  'General Document': 'tab-files-general-document',
};

function computePortalCategoryCounts(
  files: readonly PatientFileData[]
): Record<PortalFilesFilterKey, number> {
  const counts = { all: files.length, uncategorized: 0 } as Record<PortalFilesFilterKey, number>;
  for (const cat of CLINICAL_DOCUMENT_CATEGORIES) {
    counts[cat] = 0;
  }
  for (const file of files) {
    if (isImageOnlyDocumentCategory(file.category)) continue;
    counts[file.category as PortalFilesFilterKey] += 1;
  }
  return counts;
}

function formatFileSize(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return null;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveCategoryBadgeLabel(file: PatientFileData, copy: StorageCopyLocale): string {
  if (file.category === 'uncategorized') {
    return file.rawCategory?.trim() || copy.uncategorizedCategory;
  }
  return copy.categories[file.category];
}

function PortalFileRow({
  file,
  t,
  copy,
  onPreview,
}: {
  readonly file: PatientFileData;
  readonly t: PortalTranslations;
  readonly copy: StorageCopyLocale;
  readonly onPreview: (doc: PreviewableDocument) => void;
}): React.ReactElement {
  const isImg = isImageFileName(file.file_name);
  const categoryLabel = resolveCategoryBadgeLabel(file, copy);
  const sizeLabel = formatFileSize(file.file_size);
  const statusLabel =
    file.status === 'pending_review'
      ? t.profileTab.fileStatusPending
      : t.profileTab.fileStatusApproved;

  return (
    <div
      className="file-item-row"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '10px',
        padding: '14px 18px',
        background: '#F8FAF8',
        borderRadius: '12px',
        border: '1px solid #E6EAE7',
        marginBottom: '10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 200px' }}>
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isImg ? '#B45309' : '#1C3B2B',
            flexShrink: 0,
          }}
        >
          {isImg ? <FileImage className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <h4
            style={{
              margin: 0,
              fontSize: '14.5px',
              fontWeight: 800,
              color: 'var(--ns-forest)',
              wordBreak: 'break-word',
            }}
          >
            {file.file_name}
          </h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                background: '#FFFFFF',
                color: '#1C3B2B',
                border: '1px solid #CBD5E1',
              }}
            >
              {categoryLabel}
            </span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>
              {statusLabel} • {file.creation || t.profileTab.recentDateFallback}
              {sizeLabel ? ` • ${sizeLabel}` : ''}
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
        <a
          href={file.file_url}
          target="_blank"
          rel="noopener noreferrer"
          className="gh-btn-accent-sm"
          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <span>{copy.actionOpenFile}</span>
        </a>
        <button
          type="button"
          onClick={() =>
            onPreview({
              id: file.name,
              fileName: file.file_name,
              fileCategory:
                file.category === 'uncategorized'
                  ? file.rawCategory ?? undefined
                  : file.category,
            })
          }
          style={{
            padding: '6px 14px',
            fontSize: '12.5px',
            fontWeight: 700,
            borderRadius: '8px',
            border: '1.5px solid #CBD5E1',
            background: '#FFFFFF',
            color: '#334155',
            cursor: 'pointer',
          }}
        >
          {t.profileTab.followUpPhotosPreviewBtn}
        </button>
      </div>
    </div>
  );
}

function PortalFilesEmptyState({
  activeFilter,
  t,
  copy,
  uploadTargetCategory,
  onOpenUpload,
}: {
  readonly activeFilter: PortalFilesFilterKey;
  readonly t: PortalTranslations;
  readonly copy: StorageCopyLocale;
  readonly uploadTargetCategory: DocumentCategory;
  readonly onOpenUpload: (cat: DocumentCategory) => void;
}): React.ReactElement {
  const isDietPlanFilter = activeFilter === 'Diet Plan';

  return (
    <div
      style={{
        padding: '24px',
        background: '#F8FAFC',
        borderRadius: '12px',
        border: '1.5px dashed #E2E8F0',
        color: '#64748B',
        fontSize: '14px',
        fontWeight: 600,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '12px',
      }}
    >
      <p style={{ margin: 0, maxWidth: '460px' }}>
        {isDietPlanFilter ? t.profileTab.filesEmptyNotice : copy.emptyCategoryNotice}
      </p>
      {!isDietPlanFilter && (
        <button
          type="button"
          onClick={() => onOpenUpload(uploadTargetCategory)}
          style={{
            padding: '7px 16px',
            borderRadius: '9px',
            background: '#1C3B2B',
            color: '#FFFFFF',
            fontSize: '12.5px',
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <FileUp className="w-3.5 h-3.5" />
          <span>{t.profileTab.btnUploadDocument}</span>
        </button>
      )}
    </div>
  );
}

/**
 * Patient portal clinical files card using canonical STORAGE_CONFIG.CATEGORIES filter pills and badges.
 */
export function PortalClinicalFilesCard({
  files,
  activeFilter,
  onFilterChange,
  t,
  locale,
  onPreview,
  onOpenUpload,
}: PortalClinicalFilesCardProps): React.ReactElement {
  const copy = useMemo(() => getStorageCopy(locale), [locale]);
  const counts = useMemo(() => computePortalCategoryCounts(files), [files]);

  const filteredFiles = useMemo(() => {
    if (activeFilter === 'all') return files;
    return files.filter((file) => file.category === activeFilter);
  }, [activeFilter, files]);

  const uploadTargetCategory: DocumentCategory =
    isPatientSelfServiceCategory(activeFilter) && !isImageOnlyDocumentCategory(activeFilter)
      ? activeFilter
      : STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY;

  const pills: Array<{
    readonly key: PortalFilesFilterKey;
    readonly label: string;
    readonly count: number;
    readonly testId: string;
  }> = [
    { key: 'all', label: copy.allCategories, count: counts.all, testId: 'tab-files-all' },
    ...CLINICAL_DOCUMENT_CATEGORIES.map((cat) => ({
      key: cat as PortalFilesFilterKey,
      label: copy.categories[cat],
      count: counts[cat],
      testId: CATEGORY_TAB_TEST_IDS[cat],
    })),
    ...(counts.uncategorized > 0
      ? [
          {
            key: 'uncategorized' as const,
            label: copy.uncategorizedCategory,
            count: counts.uncategorized,
            testId: 'tab-files-uncategorized',
          },
        ]
      : []),
  ];

  return (
    <div className="gh-portal-files-card">
      <div
        className="files-header-row"
        style={{ display: 'flex', flexDirection: 'column', gap: '12.5px', marginBottom: '18px' }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <h3 className="card-subtitle" style={{ margin: 0 }} data-ns-i18n="files_section_title">
            {t.profileTab.filesSectionTitle}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
              {t.profileTab.filesUpdatedBadge}
            </span>
            <button
              type="button"
              onClick={() => onOpenUpload(uploadTargetCategory)}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                background: '#047857',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>{t.profileTab.btnUploadDocument}</span>
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={t.profileTab.filesSectionTitle}
          className="ns-files-tabs"
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            background: '#F1F5F9',
            padding: '4px',
            borderRadius: '12px',
            gap: '6px',
            width: 'fit-content',
            maxWidth: '100%',
            border: '1.5px solid #E2E8F0',
          }}
        >
          {pills.map((pill) => {
            const isActive = activeFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={pill.testId}
                className={`ns-files-tab-btn ${isActive ? 'active' : ''}`}
                onClick={() => onFilterChange(pill.key)}
                style={{
                  padding: '7px 14px',
                  borderRadius: '9px',
                  fontSize: '12.5px',
                  fontWeight: 800,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  background: isActive ? 'var(--ns-forest)' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#475569',
                  fontFamily: 'inherit',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>{pill.label}</span>
                <span
                  style={{
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    background: isActive ? 'rgba(255,255,255,0.18)' : '#E2E8F0',
                    color: isActive ? '#E7C67A' : '#475569',
                  }}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="files-list" id="erp-clinical-files-container">
        {filteredFiles.length > 0 ? (
          filteredFiles.map((file) => (
            <PortalFileRow
              key={file.name}
              file={file}
              t={t}
              copy={copy}
              onPreview={onPreview}
            />
          ))
        ) : (
          <PortalFilesEmptyState
            activeFilter={activeFilter}
            t={t}
            copy={copy}
            uploadTargetCategory={uploadTargetCategory}
            onOpenUpload={onOpenUpload}
          />
        )}
      </div>
    </div>
  );
}
