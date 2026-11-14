import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import {
  getFileStreamService,
  FileAccessUnauthorizedError,
  FileAccessForbiddenError,
  FileNotFoundError,
} from '@/modules/storage/application/get-file-stream.service';
import { STORAGE_CONFIG } from '@/config/storage';

export const runtime = 'nodejs';

interface RouteContext {
  params: Promise<{
    fileId: string;
  }>;
}

/**
 * Authenticated Secure Streaming Proxy
 * GET /api/storage/files/[fileId]?action=view|download
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const session = await auth();
    const rawUser = session?.user as Record<string, unknown> | undefined;
    const userRole = (rawUser?.role as string) || '';
    const patientId = (rawUser?.patient_id as string) || (rawUser?.patientId as string);

    if (!session || !rawUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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

    // Content-Disposition: inline (for in-browser preview) vs attachment (for download)
    const dispositionType = action === 'download' ? 'attachment' : 'inline';
    const encodedFileName = encodeURIComponent(result.fileName);
    const contentDisposition = `${dispositionType}; filename="${encodedFileName}"; filename*=UTF-8''${encodedFileName}`;

    const headers = new Headers();
    headers.set('Content-Type', result.contentType);
    headers.set('Content-Disposition', contentDisposition);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Content-Security-Policy', STORAGE_CONFIG.PROXY.CSP_HEADER);

    if (result.contentLength) {
      headers.set('Content-Length', result.contentLength.toString());
    }

    // Stream directly via Response (Next.js supports ReadableStream / NodeJS.ReadableStream)
    return new Response(result.stream as unknown as BodyInit, {
      status: 200,
      headers,
    });
  } catch (err: unknown) {
    if (err instanceof FileAccessUnauthorizedError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (err instanceof FileAccessForbiddenError) {
      return NextResponse.json({ error: err.message || 'Forbidden: Download disabled by clinic administration' }, { status: 403 });
    }
    if (err instanceof FileNotFoundError) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }

    console.error('[Storage File Proxy Error]:', err);
    return NextResponse.json({ error: 'Internal server error retrieving file' }, { status: 500 });
  }
}
