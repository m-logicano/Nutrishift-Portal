'use client';

import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  BookOpen,
  Download,
  Eye,
  Library,
  Loader2,
  Package,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  grantPatientResourceEntitlementAction,
  revokePatientResourceEntitlementAction,
} from '@/actions/resources';
import { ResourcePickerPopover } from '@/components/admin/resources/ResourcePickerPopover';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { getResourcesCopy } from '@/copy/resources';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import type { PatientResourcesSectionData } from '@/lib/patients/patient-profile-sections.service';
import type { UnifiedResourceCatalogItem } from '@/modules/resources/domain/resource.types';
import type { ActiveCustomerAssetEntitlement } from '@/modules/resources/infrastructure/repos/resource-entitlement.repo';

export interface PatientGrantedResourcesPanelProps {
  readonly patientId: string;
  readonly data: PatientResourcesSectionData;
  readonly locale?: 'ar' | 'en';
  readonly onChanged: () => void;
}

const GrantFormSchema = z.object({
  allowDownload: z.boolean(),
  validUntil: z
    .string()
    .trim()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'YYYY-MM-DD'),
});

type GrantFormValues = z.infer<typeof GrantFormSchema>;

function getAssetStatus(
  entry: ActiveCustomerAssetEntitlement,
  clinicToday: string
): 'active' | 'expired' | 'revoked' | 'inactive_asset' {
  if (entry.entitlement.revokedAt) return 'revoked';
  if (!entry.asset.isActive) return 'inactive_asset';
  if (entry.entitlement.validUntil && entry.entitlement.validUntil < clinicToday) {
    return 'expired';
  }
  return 'active';
}

export function PatientGrantedResourcesPanel({
  patientId,
  data,
  locale = 'ar',
  onChanged,
}: PatientGrantedResourcesPanelProps): React.ReactElement {
  const copy = getResourcesCopy(locale).patientLibrary;
  const assetKinds = getResourcesCopy(locale).assetKinds;
  const isEn = locale === 'en';

  const [grantOpen, setGrantOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<UnifiedResourceCatalogItem | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ActiveCustomerAssetEntitlement | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const form = useForm<GrantFormValues>({
    resolver: zodResolver(GrantFormSchema),
    defaultValues: { allowDownload: true, validUntil: '' },
  });

  if (!data.customerId) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-amber-950">{copy.noCustomerTitle}</h3>
          <p className="text-xs text-amber-900/80">{copy.noCustomerDesc}</p>
        </div>
      </div>
    );
  }

  const customerId = data.customerId;

  const handleOpenGrant = (): void => {
    setSelectedItem(null);
    form.reset({ allowDownload: true, validUntil: '' });
    setGrantOpen(true);
  };

  const handleSubmitGrant = async (values: GrantFormValues): Promise<void> => {
    if (!selectedItem) return;
    if (
      selectedItem.ref.providerKey !== 'registered_asset' &&
      selectedItem.ref.providerKey !== 'digital_product'
    ) {
      return;
    }

    setBusyId('grant-submit');
    setFeedback(null);
    const res = await grantPatientResourceEntitlementAction({
      patientId,
      customerId,
      providerKey: selectedItem.ref.providerKey,
      resourceId: selectedItem.ref.resourceId,
      allowDownload: values.allowDownload,
      validUntil: values.validUntil.trim() || null,
    });
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }

    setGrantOpen(false);
    setSelectedItem(null);
    setFeedback({ kind: 'ok', text: copy.grantSuccess });
    onChanged();
  };

  const handleRegrant = async (entry: ActiveCustomerAssetEntitlement): Promise<void> => {
    setBusyId(entry.entitlement.id);
    setFeedback(null);
    const res = await grantPatientResourceEntitlementAction({
      patientId,
      customerId,
      providerKey: 'registered_asset',
      resourceId: entry.asset.id,
      allowDownload: entry.entitlement.allowDownload,
      validUntil: null,
    });
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setFeedback({ kind: 'ok', text: copy.grantSuccess });
    onChanged();
  };

  const handleConfirmRevoke = async (): Promise<void> => {
    if (!revokeTarget) return;
    setBusyId(revokeTarget.entitlement.id);
    setFeedback(null);
    const res = await revokePatientResourceEntitlementAction({
      patientId,
      customerId,
      resourceId: revokeTarget.asset.id,
    });
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setRevokeTarget(null);
    setFeedback({ kind: 'ok', text: copy.revokeSuccess });
    onChanged();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#1C3B2B] shrink-0">
            <Library className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{copy.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        {data.canManage ? (
          <Button
            type="button"
            onClick={handleOpenGrant}
            className="bg-[#1C3B2B] hover:bg-[#163022] text-[#E7C67A] text-xs font-bold shrink-0"
          >
            <Plus className="w-4 h-4 me-1.5" />
            {copy.grantBtn}
          </Button>
        ) : (
          <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
            {copy.noManagePermission}
          </span>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Clinic Resources (MariaDB) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-[#F9F8F6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#1C3B2B]" />
            <h3 className="text-sm font-bold text-[#1C3B2B]">{copy.clinicSectionTitle}</h3>
          </div>
          <span className="text-[11px] font-mono font-bold bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-md">
            {data.registeredAssets.length}
          </span>
        </div>

        {data.registeredAssets.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">{copy.clinicEmpty}</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.registeredAssets.map((entry) => {
              const status = getAssetStatus(entry, data.clinicToday);
              const title = isEn ? entry.asset.titleEn : entry.asset.titleAr;
              const statusStyle =
                status === 'active'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : status === 'expired'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200';
              const statusLabel =
                status === 'active'
                  ? copy.statusActive
                  : status === 'expired'
                    ? copy.statusExpired
                    : status === 'inactive_asset'
                      ? copy.statusInactiveAsset
                      : copy.statusRevoked;

              return (
                <div
                  key={entry.entitlement.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">{title}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${statusStyle}`}>
                        {statusLabel}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-[#8B6A24] border border-[#C59B48]/30">
                        {assetKinds[entry.asset.resourceKind]}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                        {copy.sourceLabels[entry.entitlement.sourceModule]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span>
                        {copy.grantedAtLabel}:{' '}
                        <strong className="font-mono text-slate-700">
                          {formatDateDDMMYYYY(entry.entitlement.grantedAt.slice(0, 10))}
                        </strong>
                      </span>
                      <span>
                        {copy.validUntilLabel}:{' '}
                        <strong className="font-mono text-slate-700">
                          {entry.entitlement.validUntil
                            ? formatDateDDMMYYYY(entry.entitlement.validUntil)
                            : copy.noExpiryLabel}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {entry.entitlement.allowDownload ? (
                          <Download className="w-3 h-3 text-emerald-700" />
                        ) : (
                          <Eye className="w-3 h-3 text-slate-500" />
                        )}
                        {entry.entitlement.allowDownload
                          ? copy.allowDownloadYes
                          : copy.allowDownloadNo}
                      </span>
                    </div>
                  </div>

                  {data.canManage && (
                    <div className="flex items-center gap-2 shrink-0">
                      {status === 'active' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === entry.entitlement.id}
                          onClick={() => setRevokeTarget(entry)}
                          className="border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold"
                        >
                          <Trash2 className="w-3.5 h-3.5 me-1" />
                          {copy.revokeBtn}
                        </Button>
                      ) : entry.asset.isActive ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === entry.entitlement.id}
                          onClick={() => void handleRegrant(entry)}
                          className="border-emerald-200 text-[#1C3B2B] hover:bg-emerald-50 text-[11px] font-bold"
                        >
                          {busyId === entry.entitlement.id ? (
                            <Loader2 className="w-3.5 h-3.5 me-1 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3.5 h-3.5 me-1" />
                          )}
                          {copy.regrantBtn}
                        </Button>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Paid Store Digital Products (ERPNext) */}
      <section className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-[#F9F8F6] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#C59B48]" />
            <h3 className="text-sm font-bold text-[#1C3B2B]">{copy.storeSectionTitle}</h3>
          </div>
          <span className="text-[11px] text-slate-500">{copy.storeReadonlyNote}</span>
        </div>

        {data.digitalProducts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">{copy.storeEmpty}</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.digitalProducts.map((prod) => (
              <div
                key={prod.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{prod.title}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#1C3B2B] border border-emerald-200">
                      {copy.accessTypeLabels[prod.accessType]}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="font-mono">{prod.itemCode}</span>
                    {prod.purchaseDate && (
                      <span className="font-mono">{formatDateDDMMYYYY(prod.purchaseDate)}</span>
                    )}
                    <span>
                      {prod.allowDownload ? copy.allowDownloadYes : copy.allowDownloadNo}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Grant Modal (Light Clinical Theme) */}
      {grantOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-[#F9F8F6] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#1C3B2B]">{copy.grantDialogTitle}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">{copy.grantDialogSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setGrantOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void form.handleSubmit(handleSubmitGrant)(e)}
              className="p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {copy.selectedResourceLabel}
                </label>
                {selectedItem ? (
                  <div className="rounded-xl border border-[#C59B48]/40 bg-amber-50/40 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1C3B2B] truncate">
                      {isEn ? selectedItem.titleEn : selectedItem.titleAr}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      className="text-[11px] font-bold text-[#8B6A24] hover:underline shrink-0 cursor-pointer"
                    >
                      {copy.changeResourceBtn}
                    </button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPickerOpen(true)}
                    className="w-full justify-center border-dashed border-[#C59B48]/60 text-[#1C3B2B] hover:bg-amber-50/40 text-xs font-bold"
                  >
                    <Plus className="w-3.5 h-3.5 me-1.5" />
                    {copy.pickResourceBtn}
                  </Button>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  {...form.register('allowDownload')}
                  className="rounded border-slate-300 text-[#1C3B2B]"
                />
                <span>{copy.allowDownloadLabel}</span>
              </label>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {copy.validUntilFieldLabel}
                </label>
                <Controller
                  control={form.control}
                  name="validUntil"
                  render={({ field }) => (
                    <DateInput
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      min={data.clinicToday}
                    />
                  )}
                />
                {form.formState.errors.validUntil && (
                  <p className="text-[11px] text-rose-600">
                    {form.formState.errors.validUntil.message}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setGrantOpen(false)}
                  className="text-xs"
                >
                  <X className="w-3.5 h-3.5 me-1" />
                  {isEn ? 'Cancel' : 'إلغاء'}
                </Button>
                <Button
                  type="submit"
                  disabled={!selectedItem || busyId === 'grant-submit'}
                  className="bg-[#1C3B2B] hover:bg-[#163022] text-[#E7C67A] text-xs font-bold"
                >
                  {busyId === 'grant-submit' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 me-1.5 animate-spin" />
                      {copy.savingBtn}
                    </>
                  ) : (
                    copy.submitGrantBtn
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Revoke Modal */}
      {revokeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xl">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900">{copy.confirmRevokeTitle}</h3>
              <p className="text-xs text-slate-600">
                {copy.confirmRevokeDesc(
                  isEn ? revokeTarget.asset.titleEn : revokeTarget.asset.titleAr
                )}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRevokeTarget(null)}
                className="text-xs"
              >
                {isEn ? 'Cancel' : 'إلغاء'}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={busyId === revokeTarget.entitlement.id}
                onClick={() => void handleConfirmRevoke()}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                {busyId === revokeTarget.entitlement.id ? (
                  <Loader2 className="w-3.5 h-3.5 me-1 animate-spin" />
                ) : null}
                {copy.confirmRevokeBtn}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ResourcePickerPopover
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        locale={locale}
        allowedProviders={['registered_asset', 'digital_product']}
        onSelectItem={(item) => {
          setSelectedItem(item);
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
