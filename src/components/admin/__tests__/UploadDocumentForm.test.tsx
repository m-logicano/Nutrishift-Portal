import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { mergeCanonicalDocumentCategories } from '@/config/storage';

vi.mock('@/actions/storage', () => ({
  uploadDocumentAction: vi.fn(),
}));

vi.mock('@/components/admin/PatientSearchCombobox', () => ({
  PatientSearchCombobox: () => <div data-testid="patient-search-mock" />,
}));

import { UploadDocumentForm } from '../UploadDocumentForm';

describe('UploadDocumentForm (Admin Vault)', () => {
  it('merges canonical categories including Follow-up Personal Photos and renders localized labels', () => {
    const merged = mergeCanonicalDocumentCategories([
      'Diet Plan',
      'Lab Test / InBody',
      'Radiology & Scans',
      'Prescription',
      'General Document',
    ]);
    expect(merged).toContain('Follow-up Personal Photos');

    const html = renderToStaticMarkup(<UploadDocumentForm categories={merged} />);
    expect(html).toContain('صور شخصية للمتابعة');
    expect(html).toContain('خطة غذائية');
  });

  it('restricts FileDropzone to images and enables camera mode when Follow-up Personal Photos is the initial category', () => {
    const html = renderToStaticMarkup(
      <UploadDocumentForm categories={['Follow-up Personal Photos']} />
    );
    expect(html).toContain('accept=".jpg,.jpeg,.png,.webp"');
    expect(html).toContain('data-testid="photo-mode-upload"');
    expect(html).toContain('data-testid="photo-mode-camera"');

    const dietHtml = renderToStaticMarkup(
      <UploadDocumentForm categories={['Diet Plan']} />
    );
    expect(dietHtml).not.toContain('data-testid="photo-mode-camera"');
  });
});
