import {
  IStorageProvider,
  StorageUploadInput,
  StoredFileDescriptor,
  StorageStreamResult,
} from '../domain/storage-provider.interface';
import { Readable } from 'stream';

export class LocalStorageProvider implements IStorageProvider {
  private files: Map<
    string,
    {
      descriptor: StoredFileDescriptor;
      buffer: Buffer;
    }
  > = new Map();

  async upload(input: StorageUploadInput): Promise<StoredFileDescriptor> {
    const fileId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const fileUrl = `/local/storage/${input.fileName}`;

    const descriptor: StoredFileDescriptor = {
      fileId,
      fileName: input.fileName,
      fileUrl,
      fileSize: input.fileBuffer.length,
      mimeType: input.mimeType,
      isPrivate: input.isPrivate,
      provider: 'local',
      storageKey: fileId,
      createdAt: new Date().toISOString(),
    };

    this.files.set(fileId, { descriptor, buffer: input.fileBuffer });
    return descriptor;
  }

  async getStream(storageKeyOrUrl: string): Promise<StorageStreamResult> {
    const entry = this.files.get(storageKeyOrUrl);
    if (!entry) {
      throw new Error(`File with key ${storageKeyOrUrl} not found in local storage.`);
    }

    const stream = Readable.from(entry.buffer);
    return {
      stream,
      contentLength: entry.buffer.length,
      contentType: entry.descriptor.mimeType,
      fileName: entry.descriptor.fileName,
    };
  }

  async delete(storageKeyOrUrl: string): Promise<boolean> {
    return this.files.delete(storageKeyOrUrl);
  }

  /**
   * Helper for tests
   */
  clear(): void {
    this.files.clear();
  }
}
