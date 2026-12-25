'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { STORAGE_CONFIG, type CameraFacingMode } from '@/config/storage';
import { getStorageCopy } from '@/copy/storage';
import {
  captureVideoFrameToFile,
  classifyCameraError,
  isLiveCameraSupported,
  normalizeCapturedFile,
  requestCameraStream,
  stopMediaStream,
  type CameraErrorCode,
} from '@/lib/storage/camera-capture';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export interface CameraPhotoCaptureProps {
  readonly onPhotoCaptured: (file: File) => void;
  readonly disabled?: boolean;
  readonly locale?: AdminUiLocale;
}

type CaptureState =
  | { readonly kind: 'starting' }
  | { readonly kind: 'streaming' }
  | { readonly kind: 'preview'; readonly file: File; readonly previewUrl: string }
  | { readonly kind: 'error'; readonly code: CameraErrorCode };

function revokePreviewUrl(state: CaptureState): void {
  if (state.kind === 'preview') {
    URL.revokeObjectURL(state.previewUrl);
  }
}

/**
 * Live in-app camera capture widget with front/rear switching, preview/retake, and native mobile fallback.
 */
export function CameraPhotoCapture({
  onPhotoCaptured,
  disabled = false,
  locale = 'ar',
}: CameraPhotoCaptureProps): React.ReactElement {
  const copy = getStorageCopy(locale).camera;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<CameraFacingMode>(
    STORAGE_CONFIG.CAMERA.DEFAULT_FACING_MODE
  );
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [restartTick, setRestartTick] = useState(0);
  const [state, setState] = useState<CaptureState>({ kind: 'starting' });
  const [isCapturing, setIsCapturing] = useState(false);

  const stopActiveStream = useCallback((): void => {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function startCamera(): Promise<void> {
      if (!isLiveCameraSupported()) {
        if (!cancelled) setState({ kind: 'error', code: 'unsupportedContext' });
        return;
      }

      setState({ kind: 'starting' });
      try {
        const stream = await requestCameraStream(facingMode);
        if (cancelled) {
          stopMediaStream(stream);
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setState({ kind: 'streaming' });

        if (navigator.mediaDevices?.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (!cancelled) setHasMultipleCameras(videoInputs.length > 1);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setState({ kind: 'error', code: classifyCameraError(err) });
        }
      }
    }

    void startCamera();
    return () => {
      cancelled = true;
      stopActiveStream();
    };
  }, [facingMode, restartTick, stopActiveStream]);

  useEffect(() => {
    return () => {
      revokePreviewUrl(state);
    };
  }, [state]);

  const handleCapture = async (): Promise<void> => {
    if (!videoRef.current || disabled || isCapturing) return;
    setIsCapturing(true);
    try {
      const file = await captureVideoFrameToFile(videoRef.current);
      const previewUrl = URL.createObjectURL(file);
      stopActiveStream();
      setState({ kind: 'preview', file, previewUrl });
    } catch {
      setState({ kind: 'error', code: 'captureFailed' });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSwitchCamera = (): void => {
    if (disabled) return;
    stopActiveStream();
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleRetake = (): void => {
    setRestartTick((prev) => prev + 1);
  };

  const handleUsePhoto = (): void => {
    if (state.kind !== 'preview' || disabled) return;
    const confirmedFile = state.file;
    onPhotoCaptured(confirmedFile);
    setRestartTick((prev) => prev + 1);
  };

  const handleNativeCapture = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const picked = e.target.files?.[0];
    if (nativeInputRef.current) nativeInputRef.current.value = '';
    if (!picked || disabled) return;
    onPhotoCaptured(normalizeCapturedFile(picked));
  };

  const showViewfinder = state.kind === 'starting' || state.kind === 'streaming';

  return (
    <div className="rounded-2xl border border-slate-200 bg-[#F9F8F6] p-3 space-y-3">
      <input
        ref={nativeInputRef}
        type="file"
        accept={STORAGE_CONFIG.IMAGE_MIME_TYPES.join(',')}
        capture={facingMode}
        onChange={handleNativeCapture}
        disabled={disabled}
        className="hidden"
      />

      {showViewfinder && (
        <div className="relative overflow-hidden rounded-xl bg-slate-900 aspect-[4/3] flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={cn(
              'w-full h-full object-cover',
              facingMode === 'user' && '-scale-x-100'
            )}
          />
          {state.kind === 'starting' && (
            <div className="absolute inset-0 bg-[#163022]/80 text-white flex flex-col items-center justify-center gap-2 text-xs font-semibold">
              <Loader2 className="w-5 h-5 animate-spin text-[#E7C67A]" />
              <span>{copy.startingCamera}</span>
            </div>
          )}
        </div>
      )}

      {state.kind === 'preview' && (
        <div className="relative overflow-hidden rounded-xl bg-slate-900 aspect-[4/3]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={state.previewUrl}
            alt={copy.previewAlt}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {state.kind === 'error' && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center space-y-3"
        >
          <div className="flex flex-col items-center gap-1.5 text-amber-900">
            <AlertCircle className="w-5 h-5 text-amber-600" />
            <p className="text-xs font-semibold leading-relaxed max-w-sm">
              {copy.errors[state.code]}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={disabled}
            onClick={() => nativeInputRef.current?.click()}
            className="h-9 px-4 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-2"
          >
            <Camera className="w-4 h-4 text-[#E7C67A]" />
            <span>{copy.nativeCameraFallback}</span>
          </Button>
        </div>
      )}

      {showViewfinder && (
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || !hasMultipleCameras || state.kind !== 'streaming'}
            onClick={handleSwitchCamera}
            className="h-9 px-3 text-xs font-semibold border-slate-300 bg-white text-slate-700 gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{copy.switchCameraButton}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={disabled || state.kind !== 'streaming' || isCapturing}
            onClick={() => void handleCapture()}
            className="h-9 px-5 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-2"
          >
            {isCapturing ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#E7C67A]" />
            ) : (
              <Camera className="w-4 h-4 text-[#E7C67A]" />
            )}
            <span>{copy.captureButton}</span>
          </Button>
        </div>
      )}

      {state.kind === 'preview' && (
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={handleRetake}
            className="h-9 px-4 text-xs font-semibold border-slate-300 bg-white text-slate-700 gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.retakeButton}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            disabled={disabled}
            onClick={handleUsePhoto}
            className="h-9 px-5 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-1.5"
          >
            <Check className="w-4 h-4 text-[#E7C67A]" />
            <span>{copy.usePhotoButton}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
