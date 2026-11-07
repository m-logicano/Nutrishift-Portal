import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { uploadDocumentService } from '@/modules/storage/application/upload-document.service';
import { DocumentCategory, DocumentLifecycleStatus } from '@/modules/storage/domain/storage.types';
import { STORAGE_COPY } from '@/copy/storage';

export const runtime = 'nodejs';

/**
 * Route Handler: POST /api/storage/upload
 * Content-Type: multipart/form-data
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const rawUser = session?.user as Record<string, unknown> | undefined;
    const userRole = (rawUser?.role as string) || '';
    const sessionPatientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string);

    if (!session || !rawUser) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.unauthorized }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const requestedPatientId = (formData.get('patientId') as string | null)?.trim();
    const category = (formData.get('category') as DocumentCategory | null) || 'Diet Plan';
    const status = (formData.get('status') as DocumentLifecycleStatus | null) || 'approved';
    const notes = (formData.get('notes') as string | null)?.trim();

    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.noFileSelected }, { status: 400 });
    }

    const isStaff = ['admin', 'receptionist', 'doctor', 'dietitian'].includes(userRole);
    let resolvedPatientId = requestedPatientId;

    if (!isStaff) {
      // Patient self-service: strictly use their own patient ID
      if (!sessionPatientId) {
        return NextResponse.json({ error: STORAGE_COPY.ar.errors.forbidden }, { status: 403 });
      }
      resolvedPatientId = sessionPatientId;
    }

    if (!resolvedPatientId) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.patientRequired }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const doc = await uploadDocumentService({
      fileBuffer,
      fileName: file.name,
      patientId: resolvedPatientId,
      category,
      status: isStaff ? status : 'pending_review',
      notes,
      actor: {
        userId: session.user?.email || resolvedPatientId,
        email: session.user?.email || '',
        role: isStaff ? (userRole as 'admin' | 'doctor' | 'dietitian' | 'receptionist') : 'patient',
      },
    });

    return NextResponse.json({
      success: true,
      documentId: doc.id,
      fileName: doc.fileName,
      fileCategory: doc.fileCategory,
      fileSize: doc.fileSize,
      mimeType: doc.mimeType,
      isPrivate: doc.isPrivate,
      status: doc.status,
      proxyUrl: doc.viewProxyUrl,
    });
  } catch (err: unknown) {
    console.error('[Storage Upload API Error]:', err);
    const message = err instanceof Error ? err.message : STORAGE_COPY.ar.errors.uploadFailed;
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
