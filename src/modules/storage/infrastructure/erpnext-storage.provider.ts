import 'server-only';
import {
  IStorageProvider,
  StorageUploadInput,
  StoredFileDescriptor,
  StorageStreamResult,
} from '../domain/storage-provider.interface';
import { STORAGE_CONFIG } from '@/config/storage';

export class ERPNextStorageError extends Error {
  constructor(
    message: string,
    public status?: number,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ERPNextStorageError';
  }
}

export class ERPNextStorageProvider implements IStorageProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;

  constructor() {
    this.baseUrl =
      process.env.ERPNEXT_URL?.replace(/\/$/, '') || 'https://erpn.nutri-shift.com';
    this.apiKey = process.env.ERPNEXT_ADMIN_API_KEY || '';
    this.apiSecret = process.env.ERPNEXT_ADMIN_API_SECRET || '';
  }

  private getAuthHeader(): string {
    if (this.apiKey && this.apiSecret) {
      return `token ${this.apiKey}:${this.apiSecret}`;
    }
    return '';
  }

  /**
   * Uploads binary file to ERPNext private storage via Frappe upload_file API
   */
  async upload(input: StorageUploadInput): Promise<StoredFileDescriptor> {
    const url = `${this.baseUrl}/api/method/upload_file`;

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

    const authHeader = this.getAuthHeader();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new ERPNextStorageError(
        `ERPNext upload failed with HTTP ${response.status}: ${errorText}`,
        response.status,
        errorText
      );
    }

    const json = await response.json();
    const msg = json.message;
    if (!msg || !msg.name) {
      throw new ERPNextStorageError(
        'ERPNext upload returned unexpected payload structure.',
        response.status,
        json
      );
    }

    return {
      fileId: msg.name,
      fileName: msg.file_name || input.fileName,
      fileUrl: msg.file_url,
      fileSize: msg.file_size || input.fileBuffer.length,
      mimeType: input.mimeType,
      isPrivate: Boolean(msg.is_private ?? input.isPrivate),
      provider: 'erpnext',
      storageKey: msg.name,
      createdAt: msg.creation || new Date().toISOString(),
    };
  }

  /**
   * Streams a private file from ERPNext with admin service authorization
   */
  async getStream(storageKeyOrUrl: string): Promise<StorageStreamResult> {
    // Resolve full download URL
    let downloadUrl = storageKeyOrUrl;
    if (!downloadUrl.startsWith('http')) {
      const cleanPath = storageKeyOrUrl.startsWith('/') ? storageKeyOrUrl : `/${storageKeyOrUrl}`;
      downloadUrl = `${this.baseUrl}${cleanPath}`;
    }

    const authHeader = this.getAuthHeader();
    const response = await fetch(downloadUrl, {
      method: 'GET',
      headers: {
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
    });

    if (!response.ok || !response.body) {
      throw new ERPNextStorageError(
        `Failed to retrieve file stream from ERPNext. Status: ${response.status}`,
        response.status
      );
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    const contentLengthHeader = response.headers.get('content-length');
    const contentLength = contentLengthHeader ? parseInt(contentLengthHeader, 10) : undefined;

    return {
      stream: response.body,
      contentLength,
      contentType,
    };
  }

  /**
   * Deletes a File document from ERPNext
   */
  async delete(storageKeyOrUrl: string): Promise<boolean> {
    const fileId = storageKeyOrUrl.replace(/^.*\/File\//, '').split('?')[0];
    const url = `${this.baseUrl}/api/resource/File/${encodeURIComponent(fileId)}`;

    const authHeader = this.getAuthHeader();
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        ...(authHeader ? { Authorization: authHeader } : {}),
      },
    });

    return response.ok;
  }
}
