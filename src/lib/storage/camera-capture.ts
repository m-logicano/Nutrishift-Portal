import { STORAGE_CONFIG, type CameraFacingMode } from '@/config/storage';

export type CameraErrorCode =
  | 'permissionDenied'
  | 'cameraNotFound'
  | 'cameraInUse'
  | 'unsupportedContext'
  | 'captureFailed';

const GENERIC_CAMERA_STEMS = new Set(['image', 'photo', 'capture', 'blob', 'picture']);

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function padThree(value: number): string {
  return String(value).padStart(3, '0');
}

/**
 * Generates a collision-resistant JPEG filename for a captured follow-up photo.
 */
export function buildCapturedPhotoFileName(now: Date = new Date()): string {
  const datePart = `${now.getFullYear()}${padTwo(now.getMonth() + 1)}${padTwo(now.getDate())}`;
  const timePart = `${padTwo(now.getHours())}${padTwo(now.getMinutes())}${padTwo(now.getSeconds())}`;
  const msPart = padThree(now.getMilliseconds());
  return `${STORAGE_CONFIG.CAMERA.FILENAME_PREFIX}-${datePart}-${timePart}-${msPart}${STORAGE_CONFIG.CAMERA.OUTPUT_EXTENSION}`;
}

/**
 * Replaces generic mobile native-camera filenames (e.g. "image.jpg") with a unique timestamped name.
 */
export function normalizeCapturedFile(file: File, now: Date = new Date()): File {
  const dotIdx = file.name.lastIndexOf('.');
  const rawStem = (dotIdx > 0 ? file.name.slice(0, dotIdx) : file.name).trim().toLowerCase();
  if (rawStem && !GENERIC_CAMERA_STEMS.has(rawStem)) {
    return file;
  }
  const mimeType = file.type || STORAGE_CONFIG.CAMERA.OUTPUT_MIME_TYPE;
  return new File([file], buildCapturedPhotoFileName(now), {
    type: mimeType,
    lastModified: now.getTime(),
  });
}

/**
 * Scales video frame dimensions proportionally so the longest edge never exceeds maxDimensionPx.
 */
export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimensionPx: number = STORAGE_CONFIG.CAMERA.MAX_DIMENSION_PX
): { readonly width: number; readonly height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimensionPx) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxDimensionPx / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Builds MediaStreamConstraints requesting ideal HD resolution and soft facingMode.
 */
export function buildCameraConstraints(facingMode: CameraFacingMode): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: STORAGE_CONFIG.CAMERA.IDEAL_WIDTH_PX },
      height: { ideal: STORAGE_CONFIG.CAMERA.IDEAL_HEIGHT_PX },
    },
  };
}

/**
 * Returns true when the current browser environment exposes live getUserMedia camera access.
 */
export function isLiveCameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices !== 'undefined' &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

/**
 * Requests a live camera stream, falling back to generic video constraints on OverconstrainedError.
 */
export async function requestCameraStream(facingMode: CameraFacingMode): Promise<MediaStream> {
  if (!isLiveCameraSupported()) {
    throw new Error('Live camera API is unavailable in this context.');
  }
  try {
    return await navigator.mediaDevices.getUserMedia(buildCameraConstraints(facingMode));
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'OverconstrainedError') {
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    throw err;
  }
}

/**
 * Safely stops every track on an active MediaStream.
 */
export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

/**
 * Maps browser MediaDevices exceptions into typed CameraErrorCode keys for localized feedback.
 */
export function classifyCameraError(err: unknown): CameraErrorCode {
  if (err && typeof err === 'object' && 'name' in err) {
    const errorName = String((err as { name: unknown }).name);
    if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
      return 'permissionDenied';
    }
    if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
      return 'cameraNotFound';
    }
    if (errorName === 'NotReadableError' || errorName === 'TrackStartError') {
      return 'cameraInUse';
    }
    if (errorName === 'SecurityError' || errorName === 'TypeError') {
      return 'unsupportedContext';
    }
  }
  return 'captureFailed';
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('[camera-capture] Canvas failed to encode JPEG blob.'));
          return;
        }
        resolve(blob);
      },
      STORAGE_CONFIG.CAMERA.OUTPUT_MIME_TYPE,
      quality
    );
  });
}

/**
 * Captures the current video frame into a normalized, EXIF-free JPEG File.
 */
export async function captureVideoFrameToFile(
  video: HTMLVideoElement,
  now: Date = new Date()
): Promise<File> {
  const scaled = computeScaledDimensions(video.videoWidth, video.videoHeight);
  if (scaled.width <= 0 || scaled.height <= 0) {
    throw new Error('[camera-capture] Video frame has zero dimensions and cannot be captured.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = scaled.width;
  canvas.height = scaled.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('[camera-capture] Unable to acquire 2D canvas context for photo capture.');
  }
  ctx.drawImage(video, 0, 0, scaled.width, scaled.height);
  const blob = await canvasToJpegBlob(canvas, STORAGE_CONFIG.CAMERA.JPEG_QUALITY);
  return new File([blob], buildCapturedPhotoFileName(now), {
    type: STORAGE_CONFIG.CAMERA.OUTPUT_MIME_TYPE,
    lastModified: now.getTime(),
  });
}
