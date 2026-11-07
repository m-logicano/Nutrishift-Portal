import { describe, it, expect } from 'vitest';
import {
  detectMimeTypeFromBuffer,
  verifyBufferMatchesMime,
  InvalidFileSignatureError,
} from '@/lib/storage/magic-bytes';

describe('Magic Byte Sniffer (detectMimeTypeFromBuffer)', () => {
  it('detects PDF format from magic header %PDF-', () => {
    const pdfBuffer = Buffer.from('%PDF-1.7 header content here');
    expect(detectMimeTypeFromBuffer(pdfBuffer)).toBe('application/pdf');
    expect(verifyBufferMatchesMime(pdfBuffer, 'application/pdf')).toBe(true);
  });

  it('detects PNG format from 8-byte signature', () => {
    const pngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    expect(detectMimeTypeFromBuffer(pngBuffer)).toBe('image/png');
    expect(verifyBufferMatchesMime(pngBuffer, 'image/png')).toBe(true);
  });

  it('detects JPEG format from FF D8 FF signature', () => {
    const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    expect(detectMimeTypeFromBuffer(jpegBuffer)).toBe('image/jpeg');
    expect(verifyBufferMatchesMime(jpegBuffer, 'image/jpeg')).toBe(true);
  });

  it('detects WebP format from RIFF...WEBP signature', () => {
    // RIFF (4 bytes) + file size (4 bytes) + WEBP (4 bytes)
    const webpBuffer = Buffer.from([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x00, 0x00, 0x00, 0x00, // 4 dummy size bytes
      0x57, 0x45, 0x42, 0x50, // WEBP
      0x56, 0x50, 0x38, // VP8
    ]);
    expect(detectMimeTypeFromBuffer(webpBuffer)).toBe('image/webp');
    expect(verifyBufferMatchesMime(webpBuffer, 'image/webp')).toBe(true);
  });

  it('throws InvalidFileSignatureError on executable script disguised as PDF', () => {
    const maliciousScript = Buffer.from('#!/bin/bash\necho "exploit"');
    expect(() => detectMimeTypeFromBuffer(maliciousScript)).toThrow(InvalidFileSignatureError);
  });

  it('throws when declared MIME type does not match detected signature', () => {
    const pdfBuffer = Buffer.from('%PDF-1.4 sample data');
    expect(() => verifyBufferMatchesMime(pdfBuffer, 'image/png')).toThrow(InvalidFileSignatureError);
  });

  it('throws on empty or too small buffer', () => {
    expect(() => detectMimeTypeFromBuffer(Buffer.from([0x01, 0x02]))).toThrow(
      InvalidFileSignatureError
    );
  });
});
