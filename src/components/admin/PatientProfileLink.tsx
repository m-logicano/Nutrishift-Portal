'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { cn } from '@/lib/utils';
import {
  PatientHoverPreview,
  buildPatientProfileTitle,
} from './PatientHoverPreview';

export interface PatientProfileLinkProps {
  /**
   * The canonical patient identifier (e.g. "PAT-2026-00008").
   * Used to generate the profile route URL via PATIENT_PROFILE_CONFIG.routes.profile().
   */
  patientId?: string | null;

  /**
   * Optional display name of the patient.
   * If omitted or empty, falls back to `children` or `patientId`.
   */
  patientName?: string | null;

  /**
   * Optional phone number displayed in the hover preview and accessible title.
   * Takes precedence over `patientEmail` when present.
   */
  patientPhone?: string | null;

  /**
   * Optional email displayed in the hover preview and accessible title
   * when `patientPhone` is not set.
   */
  patientEmail?: string | null;

  /**
   * Optional custom child elements.
   * Takes precedence over `patientName` if provided.
   */
  children?: React.ReactNode;

  /**
   * Optional CSS classes to append or override styling.
   */
  className?: string;

  /**
   * Whether to display an external link icon.
   * @default false
   */
  showIcon?: boolean;

  /**
   * Target attribute for window opening.
   * @default '_blank'
   */
  target?: string;

  /**
   * Rel attribute for security when opening new tabs.
   * @default 'noopener noreferrer'
   */
  rel?: string;

  /**
   * Whether to stop click event propagation to parent elements (e.g., table rows).
   * @default true
   */
  stopRowPropagation?: boolean;

  /**
   * Optional custom click handler.
   */
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;

  /**
   * Accessible tooltip / title attribute.
   */
  title?: string;
}

/**
 * Centralized, DRY link component for navigating to a patient's full medical profile.
 * Defaults to opening in a new tab (`target="_blank"`) with propagation isolation (`e.stopPropagation()`).
 * Shows a hover preview with the patient's name and phone (or email if phone is not set).
 */
export function PatientProfileLink({
  patientId,
  patientName,
  patientPhone,
  patientEmail,
  children,
  className,
  showIcon = false,
  target = '_blank',
  rel = 'noopener noreferrer',
  stopRowPropagation = true,
  onClick,
  title,
}: PatientProfileLinkProps): React.ReactElement {
  const trimmedId = patientId?.trim() ?? '';
  const content = children ?? patientName ?? (trimmedId || '—');

  // Fail loud with warning if patient ID is absent or empty, rendering safe inert text
  if (!trimmedId) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        `[PatientProfileLink] patientId is missing or empty. patientName="${patientName}"`
      );
    }
    return <span className={className}>{content}</span>;
  }

  const href = PATIENT_PROFILE_CONFIG.routes.profile(trimmedId);
  const resolvedTitle =
    title ??
    buildPatientProfileTitle({
      patientId: trimmedId,
      patientName,
      patientPhone,
      patientEmail,
    });

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (stopRowPropagation) {
      e.stopPropagation();
    }
    onClick?.(e);
  };

  return (
    <PatientHoverPreview
      patientId={trimmedId}
      patientName={patientName}
      patientPhone={patientPhone}
      patientEmail={patientEmail}
    >
      <Link
        href={href}
        target={target}
        rel={rel}
        onClick={handleClick}
        title={resolvedTitle}
        aria-label={resolvedTitle}
        className={cn(
          'inline-flex items-center gap-1 hover:underline text-slate-900 hover:text-emerald-700 transition-colors cursor-pointer',
          className
        )}
      >
        <span>{content}</span>
        {showIcon && (
          <ExternalLink
            className="w-3 h-3 text-slate-400 shrink-0 inline-block"
            aria-hidden="true"
          />
        )}
      </Link>
    </PatientHoverPreview>
  );
}
