'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Mail, Phone, User } from 'lucide-react';
import { z } from 'zod';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

const PatientContactResponseSchema = z.object({
  patientId: z.string(),
  patientName: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
});

type PatientContactData = z.infer<typeof PatientContactResponseSchema>;

export type PatientHoverContact =
  | { readonly kind: 'phone'; readonly value: string }
  | { readonly kind: 'email'; readonly value: string };

interface CachedContactEntry {
  readonly data: PatientContactData;
  readonly expiresAt: number;
}

const contactCache = new Map<string, CachedContactEntry>();
const inFlightRequests = new Map<string, Promise<PatientContactData | null>>();

function normalizeContactValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolves the primary contact to display on patient hover:
 * prefers phone number, falling back to email when phone is absent or blank.
 */
export function resolvePatientHoverContact(
  phone?: string | null,
  email?: string | null
): PatientHoverContact | null {
  const normalizedPhone = normalizeContactValue(phone);
  if (normalizedPhone) {
    return { kind: 'phone', value: normalizedPhone };
  }
  const normalizedEmail = normalizeContactValue(email);
  if (normalizedEmail) {
    return { kind: 'email', value: normalizedEmail };
  }
  return null;
}

/**
 * Builds the accessible title / aria-label for a patient profile link,
 * appending the phone (or email fallback) when available.
 */
export function buildPatientProfileTitle(params: {
  readonly patientId: string;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly patientEmail?: string | null;
  readonly locale?: 'ar' | 'en';
}): string {
  const copy = getPatientProfileCopy(params.locale ?? 'ar').hoverPreview;
  const trimmedId = params.patientId.trim();
  const trimmedName = normalizeContactValue(params.patientName);
  const contact = resolvePatientHoverContact(params.patientPhone, params.patientEmail);

  if (trimmedName && contact) {
    return copy.profileTitleWithContact(trimmedName, contact.value);
  }
  if (trimmedName) {
    return copy.profileTitleWithName(trimmedName);
  }
  if (contact) {
    return copy.profileTitleWithContact(trimmedId, contact.value);
  }
  return copy.profileTitleWithId(trimmedId);
}

/** Clears the in-memory patient hover contact cache (used in unit tests). */
export function clearPatientHoverContactCache(): void {
  contactCache.clear();
  inFlightRequests.clear();
}

async function fetchPatientContactCached(
  patientId: string
): Promise<PatientContactData | null> {
  const now = Date.now();
  const cached = contactCache.get(patientId);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  const existing = inFlightRequests.get(patientId);
  if (existing) {
    return existing;
  }

  const request = (async (): Promise<PatientContactData | null> => {
    try {
      const url = PATIENT_PROFILE_CONFIG.api.contactSummary(patientId);
      const res = await fetch(url, { method: 'GET' });
      if (!res.ok) {
        if (res.status !== 404) {
          console.warn(
            `[PatientHoverPreview] Contact fetch failed status=${res.status} patientId=${patientId}`
          );
        }
        return null;
      }
      const raw: unknown = await res.json();
      const parsed = PatientContactResponseSchema.safeParse(raw);
      if (!parsed.success) {
        console.warn(
          `[PatientHoverPreview] Invalid contact payload for patientId=${patientId}`,
          parsed.error
        );
        return null;
      }
      contactCache.set(patientId, {
        data: parsed.data,
        expiresAt: Date.now() + PATIENT_PROFILE_CONFIG.hoverPreview.contactCacheTtlMs,
      });
      return parsed.data;
    } catch (err) {
      console.warn(`[PatientHoverPreview] Network error for patientId=${patientId}:`, err);
      return null;
    } finally {
      inFlightRequests.delete(patientId);
    }
  })();

  inFlightRequests.set(patientId, request);
  return request;
}

export interface PatientHoverPreviewProps {
  readonly patientId: string;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly patientEmail?: string | null;
  readonly children: React.ReactElement;
}

/**
 * Hover card displaying the patient's name together with their phone number
 * (or email if phone is not set). When neither prop is supplied, lazily fetches
 * contact details once on hover via the authenticated GET contact endpoint.
 */
export function PatientHoverPreview({
  patientId,
  patientName,
  patientPhone,
  patientEmail,
  children,
}: PatientHoverPreviewProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const isEn = locale === 'en';
  const dir: 'ltr' | 'rtl' = isEn ? 'ltr' : 'rtl';
  const copy = getPatientProfileCopy(isEn ? 'en' : 'ar').hoverPreview;
  const trimmedId = patientId.trim();

  const [isOpen, setIsOpen] = useState(false);
  const [fetched, setFetched] = useState<{
    readonly forId: string;
    readonly data: PatientContactData | null;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const propContact = resolvePatientHoverContact(patientPhone, patientEmail);
  const shouldLazyFetch = isOpen && Boolean(trimmedId) && !propContact;
  const activeFetched = fetched && fetched.forId === trimmedId ? fetched.data : null;

  useEffect(() => {
    if (!shouldLazyFetch) return;
    if (fetched && fetched.forId === trimmedId) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setIsLoading(true);
    });

    void fetchPatientContactCached(trimmedId).then((data) => {
      if (cancelled) return;
      setFetched({ forId: trimmedId, data });
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [shouldLazyFetch, trimmedId, fetched]);

  if (!trimmedId) {
    return children;
  }

  const effectiveContact =
    propContact ?? resolvePatientHoverContact(activeFetched?.phone, activeFetched?.email);
  const displayName =
    normalizeContactValue(patientName) ??
    normalizeContactValue(activeFetched?.patientName) ??
    trimmedId;

  return (
    <HoverCard
      open={isOpen}
      onOpenChange={setIsOpen}
      openDelay={PATIENT_PROFILE_CONFIG.hoverPreview.openDelayMs}
      closeDelay={PATIENT_PROFILE_CONFIG.hoverPreview.closeDelayMs}
    >
      <HoverCardTrigger asChild>{children}</HoverCardTrigger>
      <HoverCardContent
        side="top"
        align={dir === 'rtl' ? 'end' : 'start'}
        dir={dir}
        className="z-[80] pointer-events-none w-auto min-w-[200px] max-w-xs rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-lg space-y-1.5"
      >
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
          <User className="w-3.5 h-3.5 text-[#1C3B2B] shrink-0" aria-hidden="true" />
          <span className="truncate">{displayName}</span>
        </div>

        <PatientHoverContactLine
          contact={effectiveContact}
          isLoading={isLoading}
          loadingLabel={copy.loadingContact}
          emptyLabel={copy.noContactRecorded}
        />
      </HoverCardContent>
    </HoverCard>
  );
}

interface PatientHoverContactLineProps {
  readonly contact: PatientHoverContact | null;
  readonly isLoading: boolean;
  readonly loadingLabel: string;
  readonly emptyLabel: string;
}

function PatientHoverContactLine({
  contact,
  isLoading,
  loadingLabel,
  emptyLabel,
}: PatientHoverContactLineProps): React.ReactElement {
  if (isLoading && !contact) {
    return (
      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
        <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
        <span>{loadingLabel}</span>
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="text-[11px] text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  const Icon = contact.kind === 'phone' ? Phone : Mail;
  return (
    <div className="flex items-center gap-1.5 text-xs font-mono text-slate-700" dir="ltr">
      <Icon className="w-3 h-3 text-emerald-700 shrink-0" aria-hidden="true" />
      <span className="truncate">{contact.value}</span>
    </div>
  );
}
