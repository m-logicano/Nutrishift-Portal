import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { STORAGE_CONFIG } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import { getFileStreamService } from '@/modules/storage/application/get-file-stream.service';
import {
  FileAccessForbiddenError,
  FileAccessUnauthorizedError,
  FileNotFoundError,
  StorageUpstreamError,
} from '@/modules/storage/domain/storage.errors';

export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{
    fileId: string;
  }>;
}

function buildStreamHeaders(params: {
  contentType: string;
  fileName: string;
  action: 'view' | 'download';
  contentLength?: number;
}): Headers {
  const dispositionType = params.action === 'download' ? 'attachment' : 'inline';
  const encodedFileName = encodeURIComponent(params.fileName);
  const contentDisposition = `${dispositionType}; filename="${encodedFileName}"; filename*=UTF-8''${encodedFileName}`;

  const headers = new Headers();
  headers.set('Content-Type', params.contentType);
  headers.set('Content-Disposition', contentDisposition);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Cache-Control', 'private, no-store');
  headers.set('Content-Security-Policy', STORAGE_CONFIG.PROXY.CSP_HEADER);

  if (params.contentLength) {
    headers.set('Content-Length', params.contentLength.toString());
  }
  return headers;
}

function mapStreamErrorResponse(err: unknown): NextResponse {
  if (err instanceof FileAccessUnauthorizedError) {
    return NextResponse.json({ error: STORAGE_COPY.ar.errors.unauthorized }, { status: 401 });
  }
  if (err instanceof FileAccessForbiddenError) {
    return NextResponse.json({ error: err.message }, { status: 403 });
  }
  if (err instanceof FileNotFoundError) {
    return NextResponse.json({ error: STORAGE_COPY.ar.errors.fileNotFound }, { status: 404 });
  }
  if (err instanceof StorageUpstreamError) {
    return NextResponse.json({ error: STORAGE_COPY.ar.errors.upstreamStorageError }, { status: 502 });
  }
  console.error('[Storage File Proxy Error]:', err);
  return NextResponse.json({ error: 'Internal server error retrieving file' }, { status: 500 });
}

/**
 * Authenticated Secure Streaming Proxy
 * GET /api/storage/files/[fileId]?action=view|download
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    const rawUser = session?.user as Record<string, unknown> | undefined;
    if (!session || !rawUser) {
      return NextResponse.json({ error: STORAGE_COPY.ar.errors.unauthorized }, { status: 401 });
    }

    const userRole = (rawUser.role as string) || '';
    const patientId = (rawUser.patient_id as string) || (rawUser.patientId as string);
    const { fileId } = await context.params;

    if (!fileId) {
      return NextResponse.json({ error: 'Missing fileId parameter' }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action') === 'download' ? 'download' : 'view';

    const result = await getFileStreamService({
      fileId: decodeURIComponent(fileId),
      actor: {
        userId: session.user?.email || patientId,
        email: session.user?.email || '',
        role: userRole || (patientId ? 'patient' : ''),
        patientId,
      },
      action,
    });

    const headers = buildStreamHeaders({
      contentType: result.contentType,
      fileName: result.fileName,
      action,
      contentLength: result.contentLength,
    });

    return new Response(result.stream as unknown as BodyInit, { status: 200, headers });
  } catch (err: unknown) {
    return mapStreamErrorResponse(err);
  }
}
