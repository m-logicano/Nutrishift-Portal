'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  FileUp,
  GitMerge,
  KeyRound,
  MessageCircle,
  Pencil,
  Phone,
  PlusCircle,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import type { AdminUiLocale } from '@/config/locale';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { getPatientMergeCopy } from '@/copy/patient-merge';
import { getStaffManagementCopy } from '@/copy/staff-management';
import type { PatientDoc } from '@/lib/erpnext/types';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import { TierOverrideDialog } from '@/components/admin/TierOverrideDialog';
import { ProvisionPortalAccountDialog } from '@/components/admin/settings/ProvisionPortalAccountDialog';
import { Button } from '@/components/ui/button';
import { PatientDocumentUploadDialog } from './PatientDocumentUploadDialog';
import { EditPatientIdentityDialog } from './edit/EditPatientIdentityDialog';
import { DeactivatePatientDialog } from './DeactivatePatientDialog';
import { MergePatientAccountDialog } from './MergePatientAccountDialog';
import type { LinkPatientEmailConflict } from '@/modules/patients/application/link-patient-email.service';
import type { AccountMergeMode } from '@/modules/patients/domain/patient-merge.types';
import type { OrphanLeadSearchItem } from '@/app/api/admin/patients/leads-search/route';
import type { SelectedPatient } from '@/components/admin/PatientSearchCombobox';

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
  readonly profile?: PatientDoc;
  readonly canDeactivatePatient?: boolean;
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
  profile,
  canDeactivatePatient = false,
  locale,
}: PatientProfileHeaderActionsProps): React.ReactElement {
  const router = useRouter();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isPortalAccountOpen, setIsPortalAccountOpen] = useState(false);
  const [isEditIdentityOpen, setIsEditIdentityOpen] = useState(false);
  const [isDeactivateOpen, setIsDeactivateOpen] = useState(false);
  const [mergeState, setMergeState] = useState<{
    open: boolean;
    mode: AccountMergeMode;
    sourceLead?: OrphanLeadSearchItem | null;
    sourcePatient?: SelectedPatient | null;
  }>({ open: false, mode: 'absorb_lead' });
  const profileCopy = getPatientProfileCopy(locale);
  const mergeCopy = getPatientMergeCopy(locale);
  const copy = profileCopy.header;
  const editCopy = profileCopy.dossier.edit;
  const lifecycleCopy = profileCopy.lifecycle.actions;
  const isPatientDisabled = (profile?.status || '').trim().toLowerCase() === 'disabled';
  const staffCopy = getStaffManagementCopy(locale === 'en' ? 'en' : 'ar');
  const canProvisionPortalAccount = staffRole === 'admin' || staffRole === 'clinic_manager';

  const handleOpenMergeFromConflict = (conflict: LinkPatientEmailConflict): void => {
    if (conflict.kind === 'orphan_customer') {
      setMergeState({
        open: true,
        mode: 'absorb_lead',
        sourceLead: {
          customerId: conflict.conflictCustomerId,
          customerName: conflict.conflictCustomerName,
          email: conflict.email,
          mobile: null,
        },
        sourcePatient: null,
      });
    } else if (conflict.kind === 'other_patient') {
      setMergeState({
        open: true,
        mode: 'merge_patients',
        sourceLead: null,
        sourcePatient: {
          patientId: conflict.conflictPatientId,
          patientName: conflict.conflictPatientName,
          email: conflict.email,
          phone: '',
        },
      });
    }
  };
  const canEditIdentity =
    Boolean(profile) &&
    Boolean(staffRole) &&
    (STAFF_ROLE_GROUPS.frontdeskOps as readonly string[]).includes(staffRole || '');
  const canManageStatus =
    Boolean(staffRole) &&
    (STAFF_ROLE_GROUPS.clinicManagement as readonly string[]).includes(staffRole || '');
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

        {canEditIdentity && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="header-edit-patient-btn"
            onClick={() => setIsEditIdentityOpen(true)}
            className="h-8.5 px-3 gap-1.5 bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-[#E7C67A]" />
            <span>{editCopy.editPatientQuickAction}</span>
          </Button>
        )}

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

        {canManageStatus && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() =>
              setMergeState({
                open: true,
                mode: 'absorb_lead',
                sourceLead: null,
                sourcePatient: null,
              })
            }
            className="h-8.5 px-3 gap-1.5 bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold cursor-pointer"
          >
            <GitMerge className="w-3.5 h-3.5 text-[#E7C67A]" />
            <span>{mergeCopy.headerQuickButton}</span>
          </Button>
        )}

        {canDeactivatePatient && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsDeactivateOpen(true)}
            className={
              isPatientDisabled
                ? 'h-8.5 px-3 gap-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-50 border border-emerald-300/40 font-semibold cursor-pointer'
                : 'h-8.5 px-3 gap-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-50 border border-amber-300/40 font-semibold cursor-pointer'
            }
          >
            {isPatientDisabled ? (
              <UserCheck className="w-3.5 h-3.5 text-emerald-200" />
            ) : (
              <UserX className="w-3.5 h-3.5 text-amber-200" />
            )}
            <span>
              {isPatientDisabled ? lifecycleCopy.headerReactivate : lifecycleCopy.headerDeactivate}
            </span>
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
          onProvisioned={() => router.refresh()}
          onRequestMerge={handleOpenMergeFromConflict}
          initialPatient={{
            patientId,
            patientName,
            email: patientEmail,
            phone: mobile,
            customFamilyRole,
          }}
        />
      )}
      {canEditIdentity && isEditIdentityOpen && profile && (
        <EditPatientIdentityDialog
          open={isEditIdentityOpen}
          onOpenChange={setIsEditIdentityOpen}
          profile={profile}
          canManageStatus={canManageStatus}
          locale={locale}
          onRequestMerge={handleOpenMergeFromConflict}
        />
      )}

      {canManageStatus && (
        <MergePatientAccountDialog
          open={mergeState.open}
          onOpenChange={(nextOpen) => setMergeState((prev) => ({ ...prev, open: nextOpen }))}
          initialTargetPatient={{
            patientId,
            patientName,
            email: patientEmail || '',
            phone: mobile || '',
          }}
          initialMode={mergeState.mode}
          initialSourceLead={mergeState.sourceLead}
          initialSourcePatient={mergeState.sourcePatient}
          locale={locale}
          onMerged={() => router.refresh()}
        />
      )}

      {canDeactivatePatient && (
        <DeactivatePatientDialog
          open={isDeactivateOpen}
          onOpenChange={setIsDeactivateOpen}
          patientId={patientId}
          patientName={patientName}
          currentStatus={profile?.status || 'Active'}
          expectedModified={profile?.modified}
          locale={locale}
          onCompleted={() => router.refresh()}
        />
      )}
    </>
  );
}
