'use client';

import React from 'react';
import { Camera, UploadCloud } from 'lucide-react';
import type { PhotoInputMode } from '@/config/storage';
import type { PortalTranslations } from '@/lib/i18n/dictionaries';
import type { PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { PortalFollowUpPhotosGallery } from '@/components/portal/PortalFollowUpPhotosGallery';
import type { PatientFileData } from '@/modules/storage/domain/portal-file.mapper';

export interface PortalFollowUpPhotosSectionProps {
  readonly files: readonly PatientFileData[];
  readonly t: PortalTranslations;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onUploadPhoto: (mode: PhotoInputMode) => void;
}

/**
 * Standalone patient portal card for Follow-up Personal Photos, separated from clinical documents.
 */
export function PortalFollowUpPhotosSection({
  files,
  t,
  onPreview,
  onUploadPhoto,
}: PortalFollowUpPhotosSectionProps): React.ReactElement {
  return (
    <div className="gh-portal-files-card" data-testid="portal-follow-up-photos-section">
      <div
        className="files-header-row"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '12px',
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#1C3B2B',
              flexShrink: 0,
            }}
          >
            <Camera className="w-4 h-4" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h3 className="card-subtitle" style={{ margin: 0 }}>
                {t.profileTab.followUpPhotosSectionTitle}
              </h3>
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 800,
                  fontFamily: 'monospace',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  background: '#FEF3C7',
                  color: '#92400E',
                  border: '1px solid #FDE68A',
                }}
              >
                {files.length}
              </span>
            </div>
            <p style={{ margin: '3px 0 0 0', fontSize: '12.5px', color: '#64748B', fontWeight: 500 }}>
              {t.profileTab.followUpPhotosSectionSubtitle}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            data-testid="portal-follow-up-photos-camera-btn"
            onClick={() => onUploadPhoto('camera')}
            style={{
              padding: '7px 14px',
              borderRadius: '9px',
              background: '#FFFFFF',
              color: '#1C3B2B',
              fontSize: '12px',
              fontWeight: 700,
              border: '1.5px solid #1C3B2B',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{t.profileTab.followUpPhotosTakePhotoButton}</span>
          </button>

          <button
            type="button"
            data-testid="portal-follow-up-photos-upload-btn"
            onClick={() => onUploadPhoto('upload')}
            style={{
              padding: '7px 14px',
              borderRadius: '9px',
              background: '#1C3B2B',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 700,
              border: 'none',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{t.profileTab.followUpPhotosUploadButton}</span>
          </button>
        </div>
      </div>

      <PortalFollowUpPhotosGallery
        files={files}
        t={t}
        onPreview={onPreview}
        onUploadPhoto={() => onUploadPhoto('upload')}
      />
    </div>
  );
}
