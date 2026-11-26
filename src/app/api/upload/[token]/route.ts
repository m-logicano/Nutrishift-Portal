import { NextResponse } from 'next/server';
import { UploadTokenAuthError } from '@/modules/upload-tokens/domain/upload-token.types';
import {
  processPatientUpload,
  type PatientUploadFileInput,
} from '@/modules/upload-tokens/application/process-patient-upload.service';
import { DuplicateInvestigationDocumentError } from '@/modules/investigations/application/ingest-documents.use-case';
import { ensureInvestigationUploadHandlerRegistered } from '@/modules/investigations/infrastructure/upload-target-handler';

function resolveClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || '127.0.0.1';
}

/**
 * Unauthenticated zero-PII multipart upload endpoint scoped by cryptographic Redis token.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  ensureInvestigationUploadHandlerRegistered();
  const { token } = await context.params;
  const rawToken = decodeURIComponent(token);

  try {
    const formData = await request.formData();
    const entries = formData.getAll('files');
    const files: PatientUploadFileInput[] = [];
    for (const entry of entries) {
      if (entry instanceof File) {
        const buffer = Buffer.from(await entry.arrayBuffer());
        files.push({ fileBuffer: buffer, fileName: entry.name });
      }
    }

    const result = await processPatientUpload({
      rawToken,
      clientIp: resolveClientIp(request),
      files,
    });

    return NextResponse.json(
      {
        success: true,
        resultId: result.entityId,
        remainingUploads: result.tokenPayload.remainingUploads,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof UploadTokenAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof DuplicateInvestigationDocumentError) {
      return NextResponse.json(
        { error: error.message, code: 'DUPLICATE_DOCUMENT' },
        { status: 409 }
      );
    }
    const message = error instanceof Error ? error.message : 'Upload processing failed.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
