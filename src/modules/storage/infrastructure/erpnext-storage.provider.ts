import 'server-only';
import { z } from 'zod';
import { computeUploadTimeoutMs, STORAGE_CONFIG } from '@/config/storage';
import { ConfigurationError } from '@/lib/errors';
import {
  IStorageProvider,
  StorageStreamResult,
  StorageUploadInput,
  StoredFileDescriptor,
} from '../domain/storage-provider.interface';
import { StorageUpstreamError } from '../domain/storage.errors';

const ERPNextUploadPayloadSchema = z.object({
  message: z.object({
    name: z.string().min(1),
    file_name: z.string().optional(),
    file_url: z.string().min(1),
    file_size: z.number().optional(),
    is_private: z.union([z.number(), z.boolean()]).optional(),
    creation: z.string().optional(),
  }),
});

export class ERPNextStorageError extends StorageUpstreamError {
  constructor(
    message: string,
    public readonly status?: number,
    details?: unknown
  ) {
    super('ERPNextStorage', message, status, details);
    this.name = 'ERPNextStorageError';
  }
}

function requireEnvValue(key: string): string {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new ConfigurationError(
      key,
      `${key} environment variable is required for ERPNextStorageProvider.`
    );
  }
  return value;
}

function isTimeoutAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
}

function buildUploadFormData(input: StorageUploadInput): FormData {
  const formData = new FormData();
  const blob = new Blob([new Uint8Array(input.fileBuffer)], { type: input.mimeType });
  formData.append('file', blob, input.fileName);
  formData.append('filename', input.fileName);
  formData.append('is_private', input.isPrivate ? '1' : '0');
  formData.append('folder', input.folder || STORAGE_CONFIG.ERPNEXT.DEFAULT_FOLDER);

  if (input.attachedToDocType) {
    formData.append('doctype', input.attachedToDocType);
  }
  if (input.attachedToName) {
    formData.append('docname', input.attachedToName);
  }
  return formData;
}

/**
 * Storage provider backed by Frappe/ERPNext private file endpoints.
 */
export class ERPNextStorageProvider implements IStorageProvider {
  private readonly baseUrl: string;
  private readonly authHeader: string;

  constructor() {
    this.baseUrl = requireEnvValue('ERPNEXT_URL').replace(/\/$/, '');
    const apiKey = requireEnvValue('ERPNEXT_ADMIN_API_KEY');
    const apiSecret = requireEnvValue('ERPNEXT_ADMIN_API_SECRET');
    this.authHeader = `token ${apiKey}:${apiSecret}`;
  }

  /**
   * Uploads binary file to ERPNext private storage via Frappe upload_file API.
   */
  async upload(input: StorageUploadInput): Promise<StoredFileDescriptor> {
    const timeoutMs = computeUploadTimeoutMs(input.fileBuffer.length);
    const response = await this.fetchWithTimeout(
      `${this.baseUrl}/api/method/upload_file`,
      {
        method: 'POST',
        headers: { Authorization: this.authHeader },
        body: buildUploadFormData(input),
      },
      timeoutMs,
      'upload'
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new ERPNextStorageError(
        `ERPNext upload failed with HTTP ${response.status}: ${errorText}`,
        response.status,
        errorText
      );
    }

    const parsed = ERPNextUploadPayloadSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new ERPNextStorageError(
        `ERPNext upload returned invalid payload: ${parsed.error.message}`,
        response.status,
        parsed.error.issues
      );
    }

    const msg = parsed.data.message;
    return {
      fileId: msg.name,
      fileName: msg.file_name || input.fileName,
      fileUrl: msg.file_url,
      fileSize: msg.file_size ?? input.fileBuffer.length,
      mimeType: input.mimeType,
      isPrivate: Boolean(msg.is_private ?? input.isPrivate),
      provider: 'erpnext',
      storageKey: msg.name,
      createdAt: msg.creation || new Date().toISOString(),
    };
  }

  /**
   * Streams a private file from ERPNext with admin service authorization.
   */
  async getStream(storageKeyOrUrl: string): Promise<StorageStreamResult> {
    const downloadUrl = this.resolveDownloadUrl(storageKeyOrUrl);
    const response = await this.fetchWithTimeout(
      downloadUrl,
      {
        method: 'GET',
        headers: { Authorization: this.authHeader },
      },
      STORAGE_CONFIG.ERPNEXT.STREAM_TIMEOUT_MS,
      'stream'
    );

    if (!response.ok || !response.body) {
      throw new ERPNextStorageError(
        `Failed to retrieve file stream from ERPNext. Status: ${response.status}`,
        response.status
      );
    }

    const contentType =
      response.headers.get('content-type') || STORAGE_CONFIG.ERPNEXT.FALLBACK_MIME_TYPE;
    const contentLengthHeader = response.headers.get('content-length');
    const contentLength = contentLengthHeader ? parseInt(contentLengthHeader, 10) : undefined;

    return {
      stream: response.body,
      contentLength: Number.isFinite(contentLength) ? contentLength : undefined,
      contentType,
    };
  }

  /**
   * Deletes a File document from ERPNext. Returns false only if not found (404).
   */
  async delete(storageKeyOrUrl: string): Promise<boolean> {
    const fileId = storageKeyOrUrl.replace(/^.*\/File\//, '').split('?')[0];
    const url = `${this.baseUrl}/api/resource/File/${encodeURIComponent(fileId)}`;

    const response = await this.fetchWithTimeout(
      url,
      {
        method: 'DELETE',
        headers: { Authorization: this.authHeader },
      },
      STORAGE_CONFIG.ERPNEXT.REQUEST_TIMEOUT_MS,
      'delete'
    );

    if (response.status === 404) {
      return false;
    }
    if (!response.ok) {
      const errorText = await response.text();
      throw new ERPNextStorageError(
        `ERPNext delete failed with HTTP ${response.status}: ${errorText}`,
        response.status,
        errorText
      );
    }

    return true;
  }

  private async fetchWithTimeout(
    url: string,
    init: Omit<RequestInit, 'signal'>,
    timeoutMs: number,
    operation: 'upload' | 'stream' | 'delete'
  ): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err: unknown) {
      if (isTimeoutAbortError(err)) {
        throw new ERPNextStorageError(
          `ERPNext ${operation} timed out after ${timeoutMs}ms`,
          504,
          err
        );
      }
      throw err;
    }
  }

  private resolveDownloadUrl(storageKeyOrUrl: string): string {
    if (storageKeyOrUrl.startsWith('http://') || storageKeyOrUrl.startsWith('https://')) {
      const targetUrl = new URL(storageKeyOrUrl);
      const baseOrigin = new URL(this.baseUrl).origin;
      if (targetUrl.origin !== baseOrigin) {
        throw new ERPNextStorageError(
          `Refusing to stream external origin "${targetUrl.origin}" with ERPNext credentials.`,
          400
        );
      }
      return storageKeyOrUrl;
    }
    const cleanPath = storageKeyOrUrl.startsWith('/') ? storageKeyOrUrl : `/${storageKeyOrUrl}`;
    return `${this.baseUrl}${cleanPath}`;
  }
}
