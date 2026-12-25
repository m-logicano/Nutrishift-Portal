import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  buildCameraConstraints,
  buildCapturedPhotoFileName,
  captureVideoFrameToFile,
  classifyCameraError,
  computeScaledDimensions,
  normalizeCapturedFile,
  requestCameraStream,
  stopMediaStream,
} from '../camera-capture';

describe('camera-capture helpers', () => {
  const originalNavigator = globalThis.navigator;
  const originalDocument = globalThis.document;

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'document', {
      value: originalDocument,
      configurable: true,
    });
  });

  it('generates millisecond-unique JPEG filenames', () => {
    const first = buildCapturedPhotoFileName(new Date(2026, 11, 25, 14, 5, 9, 42));
    const second = buildCapturedPhotoFileName(new Date(2026, 11, 25, 14, 5, 9, 43));

    expect(first).toBe('follow-up-photo-20261225-140509-042.jpg');
    expect(second).toBe('follow-up-photo-20261225-140509-043.jpg');
    expect(first).not.toBe(second);
  });

  it('renames generic mobile camera filenames while preserving meaningful names', () => {
    const fixedDate = new Date(2026, 11, 25, 9, 30, 0, 7);
    const generic = new File(['abc'], 'image.jpg', { type: 'image/jpeg' });
    const normalized = normalizeCapturedFile(generic, fixedDate);
    expect(normalized.name).toBe('follow-up-photo-20261225-093000-007.jpg');

    const meaningful = new File(['abc'], 'week-4-front.png', { type: 'image/png' });
    expect(normalizeCapturedFile(meaningful, fixedDate).name).toBe('week-4-front.png');
  });

  it('scales dimensions proportionally without upscaling smaller frames', () => {
    expect(computeScaledDimensions(1280, 720, 1920)).toEqual({ width: 1280, height: 720 });
    expect(computeScaledDimensions(3840, 2160, 1920)).toEqual({ width: 1920, height: 1080 });
    expect(computeScaledDimensions(2000, 4000, 1920)).toEqual({ width: 960, height: 1920 });
    expect(computeScaledDimensions(0, 1080, 1920)).toEqual({ width: 0, height: 0 });
  });

  it('builds soft facingMode constraints with ideal HD resolution', () => {
    const constraints = buildCameraConstraints('user');
    expect(constraints).toEqual({
      audio: false,
      video: {
        facingMode: { ideal: 'user' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
  });

  it('retries with generic video constraints when OverconstrainedError occurs', async () => {
    const mockStream = { getTracks: () => [] } as unknown as MediaStream;
    const overconstrained = new DOMException('bad constraint', 'OverconstrainedError');
    const getUserMedia = vi
      .fn()
      .mockRejectedValueOnce(overconstrained)
      .mockResolvedValueOnce(mockStream);

    Object.defineProperty(globalThis, 'navigator', {
      value: { mediaDevices: { getUserMedia } },
      configurable: true,
    });

    const stream = await requestCameraStream('environment');
    expect(stream).toBe(mockStream);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(getUserMedia).toHaveBeenLastCalledWith({ video: true, audio: false });
  });

  it('classifies camera DOMExceptions explicitly', () => {
    expect(classifyCameraError({ name: 'NotAllowedError' })).toBe('permissionDenied');
    expect(classifyCameraError({ name: 'NotFoundError' })).toBe('cameraNotFound');
    expect(classifyCameraError({ name: 'NotReadableError' })).toBe('cameraInUse');
    expect(classifyCameraError({ name: 'SecurityError' })).toBe('unsupportedContext');
    expect(classifyCameraError(new Error('boom'))).toBe('captureFailed');
  });

  it('stops every track in a MediaStream and handles null safely', () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const stream = { getTracks: () => [{ stop: stopA }, { stop: stopB }] } as unknown as MediaStream;

    stopMediaStream(null);
    stopMediaStream(stream);

    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });

  it('fails loud on zero-dimension video frames and encodes valid frames to JPEG File', async () => {
    await expect(
      captureVideoFrameToFile({ videoWidth: 0, videoHeight: 0 } as HTMLVideoElement)
    ).rejects.toThrow(/zero dimensions/i);

    const drawImage = vi.fn();
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (cb: BlobCallback) => cb(new Blob(['jpeg-bytes'], { type: 'image/jpeg' })),
    };

    Object.defineProperty(globalThis, 'document', {
      value: { createElement: () => mockCanvas },
      configurable: true,
    });

    const video = { videoWidth: 2560, videoHeight: 1440 } as HTMLVideoElement;
    const file = await captureVideoFrameToFile(video, new Date(2026, 11, 25, 10, 0, 0, 5));

    expect(mockCanvas.width).toBe(1920);
    expect(mockCanvas.height).toBe(1080);
    expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 1920, 1080);
    expect(file.type).toBe('image/jpeg');
    expect(file.name).toBe('follow-up-photo-20261225-100000-005.jpg');
  });
});
