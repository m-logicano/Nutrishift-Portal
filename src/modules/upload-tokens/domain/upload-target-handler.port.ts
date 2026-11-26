import type {
  UploadedPatientFileDescriptor,
  UploadTokenTarget,
} from './upload-token.types';

/**
 * OCP Port implemented by modules accepting patient-portal file uploads via /upload/[token].
 */
export interface IUploadTargetHandler {
  readonly targetType: UploadTokenTarget['targetType'];
  onDocumentsUploaded(params: {
    readonly tenantId: string;
    readonly targetId: string;
    readonly patientId: string;
    readonly files: readonly {
      readonly fileBuffer: Buffer;
      readonly fileName: string;
      readonly mimeType: string;
      readonly contentSha256: string;
    }[];
    readonly uploadedDocuments?: readonly UploadedPatientFileDescriptor[];
  }): Promise<{ readonly entityId: string }>;
}
