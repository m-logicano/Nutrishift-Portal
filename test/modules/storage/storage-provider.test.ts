import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageProvider } from '@/modules/storage/infrastructure/local-storage.provider';

describe('Storage Provider Contract (LocalStorageProvider)', () => {
  let provider: LocalStorageProvider;

  beforeEach(() => {
    provider = new LocalStorageProvider();
  });

  it('uploads a file and returns complete StoredFileDescriptor', async () => {
    const buffer = Buffer.from('%PDF-1.4 sample clinical content');
    const desc = await provider.upload({
      fileBuffer: buffer,
      fileName: 'Diet_Plan_W1.pdf',
      mimeType: 'application/pdf',
      isPrivate: true,
      attachedToDocType: 'Patient',
      attachedToName: 'PAT-001',
    });

    expect(desc.fileId).toBeDefined();
    expect(desc.fileName).toBe('Diet_Plan_W1.pdf');
    expect(desc.fileSize).toBe(buffer.length);
    expect(desc.mimeType).toBe('application/pdf');
    expect(desc.isPrivate).toBe(true);
    expect(desc.provider).toBe('local');
  });

  it('retrieves stored file stream and verifies contents', async () => {
    const rawData = 'Hello Nutrishift Private Storage';
    const buffer = Buffer.from(rawData, 'utf-8');

    const desc = await provider.upload({
      fileBuffer: buffer,
      fileName: 'test.txt',
      mimeType: 'text/plain',
      isPrivate: true,
    });

    const streamResult = await provider.getStream(desc.fileId);
    expect(streamResult.contentType).toBe('text/plain');
    expect(streamResult.contentLength).toBe(buffer.length);

    // Read stream chunks
    const chunks: Buffer[] = [];
    for await (const chunk of streamResult.stream as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.from(chunk));
    }
    const resultText = Buffer.concat(chunks).toString('utf-8');
    expect(resultText).toBe(rawData);
  });

  it('deletes stored file cleanly', async () => {
    const buffer = Buffer.from('data to delete');
    const desc = await provider.upload({
      fileBuffer: buffer,
      fileName: 'delete_me.pdf',
      mimeType: 'application/pdf',
      isPrivate: true,
    });

    const deleted = await provider.delete(desc.fileId);
    expect(deleted).toBe(true);

    await expect(provider.getStream(desc.fileId)).rejects.toThrow('not found');
  });
});
