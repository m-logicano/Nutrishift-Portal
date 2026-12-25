import { describe, it, expect } from 'vitest';
import { STORAGE_CONFIG } from '@/config/storage';
import { parseUploadFormData } from '../parse-upload-form';
import { UploadValidationError } from '../../domain/storage.errors';

describe('parseUploadFormData', () => {
  it('throws UploadValidationError when file is missing', async () => {
    const formData = new FormData();
    formData.append('patientId', 'PAT-001');

    await expect(parseUploadFormData(formData)).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'NO_FILE_SELECTED',
      statusCode: 400,
    } satisfies Partial<UploadValidationError>);
  });

  it('throws UploadValidationError when patientId is missing', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'plan.pdf', { type: 'application/pdf' }));

    await expect(parseUploadFormData(formData)).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'PATIENT_REQUIRED',
      statusCode: 400,
    });
  });

  it('rejects invalid document category via Zod validation', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'plan.pdf', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-001');
    formData.append('category', 'Arbitrary Unconfigured Category');

    await expect(parseUploadFormData(formData)).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'INVALID_UPLOAD_METADATA',
      statusCode: 400,
    });
  });

  it('forces overridePatientId and forcedStatus when provided', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'lab.pdf', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-OTHER');
    formData.append('status', 'approved');
    formData.append('category', 'Lab Test / InBody');

    const parsed = await parseUploadFormData(formData, {
      overridePatientId: 'PAT-SELF',
      forcedStatus: 'pending_review',
    });

    expect(parsed.patientId).toBe('PAT-SELF');
    expect(parsed.status).toBe('pending_review');
    expect(parsed.category).toBe('Lab Test / InBody');
    expect(parsed.fileBuffer.toString('utf8')).toBe('%PDF-1.4');
    expect(parsed.fileName).toBe('lab.pdf');
  });

  it('applies optional displayName while preserving the original file extension', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'IMG_20261203.PDF', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-001');
    formData.append('category', 'Lab Test / InBody');
    formData.append('displayName', 'تحليل صورة دم كاملة');

    const parsed = await parseUploadFormData(formData);

    expect(parsed.fileName).toBe('تحليل صورة دم كاملة.pdf');
  });

  it('strips nested path segments from displayName and preserves original extension when displayName already ends with it', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'raw_scan.png', { type: 'image/png' }));
    formData.append('patientId', 'PAT-001');
    formData.append('displayName', '../../folder/InBody Report.PNG');

    const parsed = await parseUploadFormData(formData);

    expect(parsed.fileName).toBe('InBody Report.png');
  });

  it('falls back to original file.name when displayName is whitespace only', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'original_plan.pdf', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-001');
    formData.append('displayName', '   ');

    const parsed = await parseUploadFormData(formData);

    expect(parsed.fileName).toBe('original_plan.pdf');
  });

  it('allows Radiology & Scans for patient self-service uploads', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'chest-xray.pdf', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-001');
    formData.append('category', 'Radiology & Scans');

    const parsed = await parseUploadFormData(formData, {
      overridePatientId: 'PAT-001',
      allowedCategories: STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES,
    });

    expect(parsed.category).toBe('Radiology & Scans');
  });

  it('rejects disallowed categories when allowedCategories restricts patient self-service uploads', async () => {
    const formData = new FormData();
    formData.append('file', new File(['%PDF-1.4'], 'diet.pdf', { type: 'application/pdf' }));
    formData.append('patientId', 'PAT-001');
    formData.append('category', 'Diet Plan');

    await expect(
      parseUploadFormData(formData, {
        overridePatientId: 'PAT-001',
        allowedCategories: STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES,
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'FORBIDDEN_CATEGORY',
      statusCode: 403,
    });
  });
});
