import { AllowedMimeType } from '@/config/storage';

export class InvalidFileSignatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidFileSignatureError';
  }
}

/**
 * Validates the file buffer magic bytes against expected signatures.
 * Zero-dependency, pure byte matching.
 */
export function detectMimeTypeFromBuffer(buffer: Buffer | Uint8Array): AllowedMimeType {
  if (!buffer || buffer.length < 4) {
    throw new InvalidFileSignatureError('Buffer is too small to determine file signature.');
  }

  // 1. Check PDF: %PDF- (0x25, 0x50, 0x44, 0x46)
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46
  ) {
    return 'application/pdf';
  }

  // 2. Check PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // 3. Check JPEG: FF D8 FF
  if (
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }

  // 4. Check WebP: RIFF (bytes 0..3) ... WEBP (bytes 8..11)
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 && // R
    buffer[1] === 0x49 && // I
    buffer[2] === 0x46 && // F
    buffer[3] === 0x46 && // F
    buffer[8] === 0x57 && // W
    buffer[9] === 0x45 && // E
    buffer[10] === 0x42 && // B
    buffer[11] === 0x50 // P
  ) {
    return 'image/webp';
  }

  throw new InvalidFileSignatureError(
    'Unrecognized or unsupported file signature. Supported formats: PDF, JPEG, PNG, WebP.'
  );
}

/**
 * Verifies that a buffer matches the declared MIME type.
 */
export function verifyBufferMatchesMime(buffer: Buffer | Uint8Array, declaredMime: string): boolean {
  const detected = detectMimeTypeFromBuffer(buffer);
  if (detected !== declaredMime) {
    throw new InvalidFileSignatureError(
      `File content signature (${detected}) does not match declared MIME type (${declaredMime}).`
    );
  }
  return true;
}
