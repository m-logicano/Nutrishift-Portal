'use client';

import React, { useEffect, useMemo } from 'react';

export interface LocalImagePreviewProps {
  readonly file: File;
  readonly alt: string;
  readonly className?: string;
}

/**
 * Renders a local File image preview using a memoized object URL revoked automatically on change/unmount.
 */
export function LocalImagePreview({
  file,
  alt,
  className,
}: LocalImagePreviewProps): React.ReactElement | null {
  const objectUrl = useMemo(() => {
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return null;
    }
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    if (!objectUrl) return undefined;
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  if (!objectUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={objectUrl} alt={alt} className={className} />
  );
}
