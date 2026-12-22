'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  FileUp,
  KeyRound,
  MessageCircle,
  Phone,
  PlusCircle,
} from 'lucide-react';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { getStaffManagementCopy } from '@/copy/staff-management';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import { TierOverrideDialog } from '@/components/admin/TierOverrideDialog';
import { ProvisionPortalAccountDialog } from '@/components/admin/settings/ProvisionPortalAccountDialog';
import { Button } from '@/components/ui/button';
import { PatientDocumentUploadDialog } from './PatientDocumentUploadDialog';

export interface PatientIdCopyChipProps {
  readonly patientId: string;
  readonly locale: AdminUiLocale;
}

/**
 * Interactive chip allowing staff to copy the ERPNext Patient ID with 1 click.
 */
export function PatientIdCopyChip({
  patientId,
  locale,
}: PatientIdCopyChipProps): React.ReactElement {
  const [copied, setCopied] = useState(false);
  const copy = getPatientProfileCopy(locale).header;

  const handleCopy = (): void => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(patientId);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), PATIENT_PROFILE_CONFIG.clipboardFeedbackMs);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copy.copyIdTooltip}
      aria-label={`${copy.copyIdTooltip}: ${patientId}`}
      className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-50 leading-none transition cursor-pointer"
    >
      <span>{patientId}</span>
      {copied ? (
        <span className="inline-flex items-center gap-1 text-[#E7C67A] font-sans text-[11px]">
          <Check className="w-3.5 h-3.5" />
          <span>{copy.copiedIdLabel}</span>
        </span>
      ) : (
        <Copy className="w-3.5 h-3.5 text-emerald-200/80" />
      )}
    </button>
  );
}

export interface PatientProfileHeaderActionsProps {
  readonly patientId: string;
  readonly patientName: string;
  readonly patientEmail?: string | null;
  readonly customFamilyRole?: string | null;
  readonly mobile: string | null | undefined;
  readonly tier: string;
  readonly staffRole?: string;
  readonly locale: AdminUiLocale;
}

function sanitizeTelHref(phone: string | null | undefined): string | null {
  const cleaned = (phone ?? '').replace(/[^\d+]/g, '');
  return cleaned.length >= PATIENT_PROFILE_CONFIG.minTelDigits ? `tel:${cleaned}` : null;
}

/**
 * Header quick-actions cluster (WhatsApp, Call, Tier Override, Book Appointment, Upload Document).
 */
export function PatientProfileHeaderActions({
  patientId,
  patientName,
  patientEmail,
  customFamilyRole,
  mobile,
  tier,
  staffRole,
  locale,
}: PatientProfileHeaderActionsProps): React.ReactElement {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isPortalAccountOpen, setIsPortalAccountOpen] = useState(false);
  const copy = getPatientProfileCopy(locale).header;
  const staffCopy = getStaffManagementCopy(locale === 'en' ? 'en' : 'ar');
  const canProvisionPortalAccount = staffRole === 'admin' || staffRole === 'clinic_manager';
  const whatsappUrl = buildWhatsAppUrl(mobile);
  const telHref = sanitizeTelHref(mobile);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-emerald-950 text-xs font-bold transition shadow-xs"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{copy.actions.whatsApp}</span>
          </a>
        )}

        {telHref && (
          <a
            href={telHref}
            className="inline-flex items-center gap-1.5 h-8.5 px-3 rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold transition"
          >
            <Phone className="w-3.5 h-3.5 text-[#E7C67A]" />
            <span>{copy.actions.call}</span>
          </a>
        )}

        <TierOverrideDialog
          patientId={patientId}
          patientName={patientName}
          currentTier={tier}
          staffRole={staffRole}
        />

        <Button
          variant="default"
          size="sm"
          asChild
          className="h-8.5 px-3 gap-1.5 bg-[#C59B48] hover:bg-[#b58b3a] text-[#12251B] font-bold shadow-xs"
        >
          <Link href={PATIENT_PROFILE_CONFIG.routes.bookAppointment}>
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{copy.actions.bookAppointment}</span>
          </Link>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setIsUploadOpen(true)}
          className="h-8.5 px-3 gap-1.5 bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold cursor-pointer"
        >
          <FileUp className="w-3.5 h-3.5 text-[#E7C67A]" />
          <span>{copy.actions.uploadDocument}</span>
        </Button>

        {canProvisionPortalAccount && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsPortalAccountOpen(true)}
            className="h-8.5 px-3 gap-1.5 bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#E7C67A]" />
            <span>{staffCopy.provisionPortalDialog.headerQuickButton}</span>
          </Button>
        )}
      </div>

      <PatientDocumentUploadDialog
        patientId={patientId}
        patientName={patientName}
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        locale={locale}
      />

      {canProvisionPortalAccount && (
        <ProvisionPortalAccountDialog
          open={isPortalAccountOpen}
          onOpenChange={setIsPortalAccountOpen}
          locale={locale === 'en' ? 'en' : 'ar'}
          initialPatient={{
            patientId,
            patientName,
            email: patientEmail,
            phone: mobile,
            customFamilyRole,
          }}
        />
      )}
    </>
  );
}
