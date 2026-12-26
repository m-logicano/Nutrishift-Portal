'use client';

import React, { useMemo } from 'react';
import { FileImage, FileText, FileUp, ShieldCheck, UploadCloud } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  isPatientSelfServiceCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
  type DocumentSource,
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

const CLINIC_DOCUMENT_CATEGORIES = STORAGE_CONFIG.CATEGORIES.filter(
  (cat) => !isImageOnlyDocumentCategory(cat)
) as readonly Exclude<DocumentCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>[];

const PATIENT_DOCUMENT_CATEGORIES = STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES.filter(
  (cat) => !isImageOnlyDocumentCategory(cat)
) as readonly Exclude<DocumentCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>[];

export interface PortalClinicalFilesCardProps {
  readonly variant: DocumentSource;
  readonly files: readonly PatientFileData[];
  readonly activeFilter: PortalFilesFilterKey;
  readonly onFilterChange: (next: PortalFilesFilterKey) => void;
  readonly t: PortalTranslations;
  readonly locale: AdminUiLocale;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onOpenUpload?: (initialCategory: DocumentCategory) => void;
}

const CATEGORY_TAB_SLUGS: Readonly<
  Record<Exclude<DocumentCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>, string>
> = {
  'Diet Plan': 'diet-plan',
  'Lab Test / InBody': 'lab-test-inbody',
  'Radiology & Scans': 'radiology-scans',
  Prescription: 'prescription',
  'General Document': 'general-document',
};

function computePortalCategoryCounts(
  files: readonly PatientFileData[],
  categories: readonly Exclude<DocumentCategory, (typeof STORAGE_CONFIG.IMAGE_ONLY_CATEGORIES)[number]>[]
): Record<PortalFilesFilterKey, number> {
  const counts = { all: files.length, uncategorized: 0 } as Record<PortalFilesFilterKey, number>;
  for (const cat of categories) {
    counts[cat] = 0;
  }
  for (const file of files) {
    if (isImageOnlyDocumentCategory(file.category)) continue;
    const key = file.category as PortalFilesFilterKey;
    counts[key] = (counts[key] ?? 0) + 1;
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
  const isPending = file.status === 'pending_review';
  const statusLabel = isPending ? t.profileTab.fileStatusPending : t.profileTab.fileStatusApproved;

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
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                background: isPending ? '#FEF3C7' : '#ECFDF5',
                color: isPending ? '#92400E' : '#065F46',
                border: isPending ? '1px solid #FDE68A' : '1px solid #A7F3D0',
              }}
            >
              {statusLabel}
            </span>
            <span style={{ fontSize: '12px', color: '#64748B' }}>
              {file.creation || t.profileTab.recentDateFallback}
              {sizeLabel ? ` • ${sizeLabel}` : ''}
            </span>
          </div>
          {file.notes && (
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#475569' }}>
              {file.notes}
            </p>
          )}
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
  variant,
  activeFilter,
  t,
  copy,
  uploadTargetCategory,
  onOpenUpload,
}: {
  readonly variant: DocumentSource;
  readonly activeFilter: PortalFilesFilterKey;
  readonly t: PortalTranslations;
  readonly copy: StorageCopyLocale;
  readonly uploadTargetCategory: DocumentCategory;
  readonly onOpenUpload?: (cat: DocumentCategory) => void;
}): React.ReactElement {
  const isClinic = variant === 'clinic';
  const message = isClinic
    ? activeFilter === 'Diet Plan'
      ? t.profileTab.filesEmptyNotice
      : copy.portalClinicCard.emptyGeneral
    : copy.portalPatientUploadsCard.emptyNotice;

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
      <p style={{ margin: 0, maxWidth: '460px' }}>{message}</p>
      {!isClinic && onOpenUpload && (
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
          <span>{copy.portalPatientUploadsCard.uploadCta}</span>
        </button>
      )}
    </div>
  );
}

/**
 * Reusable patient portal clinical document card scoped strictly by origin (`clinic` vs `patient`).
 */
export function PortalClinicalFilesCard({
  variant,
  files,
  activeFilter,
  onFilterChange,
  t,
  locale,
  onPreview,
  onOpenUpload,
}: PortalClinicalFilesCardProps): React.ReactElement {
  const copy = useMemo(() => getStorageCopy(locale), [locale]);
  const isClinic = variant === 'clinic';
  const categories = isClinic ? CLINIC_DOCUMENT_CATEGORIES : PATIENT_DOCUMENT_CATEGORIES;
  const counts = useMemo(() => computePortalCategoryCounts(files, categories), [files, categories]);

  const filteredFiles = useMemo(() => {
    if (activeFilter === 'all') return files;
    return files.filter((file) => file.category === activeFilter);
  }, [activeFilter, files]);

  const uploadTargetCategory: DocumentCategory =
    isPatientSelfServiceCategory(activeFilter) && !isImageOnlyDocumentCategory(activeFilter)
      ? activeFilter
      : STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY;

  const testIdPrefix = isClinic ? 'tab-clinic-files' : 'tab-patient-files';
  const cardMeta = isClinic ? copy.portalClinicCard : copy.portalPatientUploadsCard;

  const pills: Array<{
    readonly key: PortalFilesFilterKey;
    readonly label: string;
    readonly count: number;
    readonly testId: string;
  }> = [
    { key: 'all', label: copy.allCategories, count: counts.all, testId: `${testIdPrefix}-all` },
    ...categories.map((cat) => ({
      key: cat as PortalFilesFilterKey,
      label: copy.categories[cat],
      count: counts[cat],
      testId: `${testIdPrefix}-${CATEGORY_TAB_SLUGS[cat]}`,
    })),
    ...(counts.uncategorized > 0
      ? [
          {
            key: 'uncategorized' as const,
            label: copy.uncategorizedCategory,
            count: counts.uncategorized,
            testId: `${testIdPrefix}-uncategorized`,
          },
        ]
      : []),
  ];

  return (
    <div
      className="gh-portal-files-card"
      data-testid={
        isClinic ? 'portal-clinic-deliverables-section' : 'portal-patient-uploads-section'
      }
    >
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '12px',
                background: isClinic ? '#ECFDF5' : '#EFF6FF',
                border: isClinic ? '1px solid #A7F3D0' : '1px solid #BFDBFE',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: isClinic ? '#1C3B2B' : '#1D4ED8',
                flexShrink: 0,
              }}
            >
              {isClinic ? <ShieldCheck className="w-4 h-4" /> : <UploadCloud className="w-4 h-4" />}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h3 className="card-subtitle" style={{ margin: 0 }}>
                  {cardMeta.title}
                </h3>
                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 800,
                    fontFamily: 'monospace',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: isClinic ? '#ECFDF5' : '#EFF6FF',
                    color: isClinic ? '#065F46' : '#1E40AF',
                    border: isClinic ? '1px solid #A7F3D0' : '1px solid #BFDBFE',
                  }}
                >
                  {files.length}
                </span>
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: '#64748B', fontWeight: 500 }}>
                {cardMeta.subtitle}
              </p>
            </div>
          </div>

          {!isClinic && onOpenUpload && (
            <button
              type="button"
              data-testid="portal-patient-uploads-btn"
              onClick={() => onOpenUpload(uploadTargetCategory)}
              style={{
                padding: '7px 15px',
                borderRadius: '9px',
                background: '#1C3B2B',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>{copy.portalPatientUploadsCard.uploadCta}</span>
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label={cardMeta.title}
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

      <div className="files-list">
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
            variant={variant}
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

export function PortalClinicDeliverablesCard(
  props: Omit<PortalClinicalFilesCardProps, 'variant' | 'onOpenUpload'>
): React.ReactElement {
  return <PortalClinicalFilesCard {...props} variant="clinic" />;
}

export function PortalPatientUploadsCard(
  props: Omit<PortalClinicalFilesCardProps, 'variant'>
): React.ReactElement {
  return <PortalClinicalFilesCard {...props} variant="patient" />;
}
