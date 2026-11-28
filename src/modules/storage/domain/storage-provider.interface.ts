import type { AttachedDocType } from '@/config/storage';

/**
 * Storage Provider Domain Interface (Ports & Adapters)
 * Decouples domain services from physical storage technologies (ERPNext, S3, MinIO, Local).
 */

export interface StoredFileDescriptor {
  fileId: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  isPrivate: boolean;
  provider: 'erpnext' | 's3' | 'local';
  storageKey: string;
  createdAt: string;
}

export interface StorageUploadInput {
  fileBuffer: Buffer;
  fileName: string;
  mimeType: string;
  isPrivate: boolean;
  folder?: string;
  attachedToDocType?: AttachedDocType;
  attachedToName?: string;
}

export interface StorageStreamResult {
  stream: NodeJS.ReadableStream | ReadableStream;
  contentLength?: number;
  contentType: string;
  fileName?: string;
}

export interface IStorageProvider {
  upload(input: StorageUploadInput): Promise<StoredFileDescriptor>;
  getStream(storageKeyOrUrl: string): Promise<StorageStreamResult>;
  delete(storageKeyOrUrl: string): Promise<boolean>;
}
