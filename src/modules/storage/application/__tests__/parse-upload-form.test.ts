import { describe, it, expect } from 'vitest';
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
  });
});
