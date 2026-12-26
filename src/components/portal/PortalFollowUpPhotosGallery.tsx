'use client';

import React, { useState } from 'react';
import { Camera, Eye, ImageOff } from 'lucide-react';
import type { PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { getStorageCopy } from '@/copy/storage';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { PortalTranslations } from '@/lib/i18n/dictionaries';
import type { PatientFileData } from '@/modules/storage/domain/portal-file.mapper';

export interface PortalFollowUpPhotosGalleryProps {
  readonly files: readonly PatientFileData[];
  readonly t: PortalTranslations;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onUploadPhoto: () => void;
}

function PortalPhotoCard({
  file,
  t,
  onPreview,
}: {
  readonly file: PatientFileData;
  readonly t: PortalTranslations;
  readonly onPreview: (doc: PreviewableDocument) => void;
}): React.ReactElement {
  const { locale } = useSafeLocale();
  const storageCopy = getStorageCopy(locale === 'en' ? 'en' : 'ar');
  const [thumbFailed, setThumbFailed] = useState(false);
  const isPending = file.status === 'pending_review';
  const statusLabel = isPending
    ? t.profileTab.fileStatusPending
    : t.profileTab.fileStatusApproved;

  const openPreview = (): void => {
    onPreview({
      id: file.name,
      fileName: file.file_name,
      fileCategory: 'Follow-up Personal Photos',
      mimeType: 'image/jpeg',
    });
  };

  return (
    <div
      style={{
        background: '#F9F8F6',
        borderRadius: '14px',
        border: '1px solid #E6EAE7',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          position: 'relative',
          aspectRatio: '4 / 3',
          background: '#F1F5F9',
          borderBottom: '1px solid #E6EAE7',
          overflow: 'hidden',
        }}
      >
        {thumbFailed ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '12px',
              textAlign: 'center',
              color: '#64748B',
            }}
          >
            <ImageOff className="w-6 h-6" aria-hidden="true" />
            <span style={{ fontSize: '11.5px', fontWeight: 600 }}>
              {t.profileTab.followUpPhotosThumbnailError}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={openPreview}
            aria-label={`${t.profileTab.followUpPhotosPreviewBtn}: ${file.file_name}`}
            style={{
              width: '100%',
              height: '100%',
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              display: 'block',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={file.file_url}
              alt={file.file_name}
              loading="lazy"
              onError={() => setThumbFailed(true)}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </button>
        )}

        <span
          style={{
            position: 'absolute',
            top: '8px',
            insetInlineStart: '8px',
            fontSize: '11px',
            fontWeight: 700,
            padding: '3px 8px',
            borderRadius: '999px',
            background: isPending ? '#FEF3C7' : '#ECFDF5',
            color: isPending ? '#92400E' : '#065F46',
            border: isPending ? '1px solid #FDE68A' : '1px solid #A7F3D0',
          }}
        >
          {statusLabel}
        </span>

        {file.source === 'clinic' && (
          <span
            style={{
              position: 'absolute',
              top: '8px',
              insetInlineEnd: '8px',
              fontSize: '10.5px',
              fontWeight: 700,
              padding: '3px 8px',
              borderRadius: '999px',
              background: 'rgba(28,59,43,0.9)',
              color: '#E7C67A',
            }}
          >
            {storageCopy.sources.clinic}
          </span>
        )}
      </div>

      <div
        style={{
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          flex: 1,
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h4
            style={{
              margin: 0,
              fontSize: '13.5px',
              fontWeight: 800,
              color: 'var(--ns-forest)',
              wordBreak: 'break-word',
            }}
          >
            {file.file_name}
          </h4>
          {file.creation && (
            <span style={{ fontSize: '11.5px', color: '#64748B', fontFamily: 'monospace' }}>
              {file.creation}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={openPreview}
            style={{
              width: '100%',
              padding: '7px 10px',
              fontSize: '12px',
              fontWeight: 700,
              borderRadius: '8px',
              border: '1.5px solid #1C3B2B',
              background: '#FFFFFF',
              color: '#1C3B2B',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
            }}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t.profileTab.followUpPhotosPreviewBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Patient portal gallery view for Follow-up Personal Photos (صور شخصية للمتابعة).
 */
export function PortalFollowUpPhotosGallery({
  files,
  t,
  onPreview,
  onUploadPhoto,
}: PortalFollowUpPhotosGalleryProps): React.ReactElement {
  if (files.length === 0) {
    return (
      <div
        style={{
          padding: '28px 24px',
          background: '#F9F8F6',
          borderRadius: '14px',
          border: '1.5px dashed #CBD5E1',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '14px',
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#1C3B2B',
          }}
        >
          <Camera className="w-5 h-5" />
        </div>
        <p style={{ margin: 0, color: '#475569', fontSize: '13.5px', fontWeight: 600, maxWidth: '460px' }}>
          {t.profileTab.followUpPhotosEmptyNotice}
        </p>
        <button
          type="button"
          onClick={onUploadPhoto}
          style={{
            padding: '8px 18px',
            borderRadius: '10px',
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
          <span>{t.profileTab.followUpPhotosUploadButton}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
        gap: '14px',
      }}
    >
      {files.map((file) => (
        <PortalPhotoCard key={file.name} file={file} t={t} onPreview={onPreview} />
      ))}
    </div>
  );
}
