'use client';

import React, { useState, useTransition } from 'react';
import { updateManualPaymentSettingsAction } from '@/actions/admin';
import type { ManualPaymentSettings, ManualPaymentChannel } from '@/modules/appointments/domain/payment-proof.types';
import { DEFAULT_CLINIC_DEFAULTS } from '@/modules/admin/clinic-settings.types';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  CreditCard,
  Plus,
  Trash2,
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

interface Props {
  initialSettings?: ManualPaymentSettings;
}

export function ManualPaymentSettingsCard({ initialSettings }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [settings, setSettings] = useState<ManualPaymentSettings>(
    initialSettings ?? DEFAULT_CLINIC_DEFAULTS.manualPaymentSettings
  );

  const handleToggleChannel = (index: number) => {
    setSettings((prev) => {
      const nextChannels = [...prev.channels];
      nextChannels[index] = {
        ...nextChannels[index],
        active: !nextChannels[index].active,
      };
      return { ...prev, channels: nextChannels };
    });
  };

  const handleUpdateChannel = <K extends keyof ManualPaymentChannel>(
    index: number,
    field: K,
    value: ManualPaymentChannel[K]
  ) => {
    setSettings((prev) => {
      const nextChannels = [...prev.channels];
      nextChannels[index] = {
        ...nextChannels[index],
        [field]: value,
      };
      return { ...prev, channels: nextChannels };
    });
  };

  const handleRemoveChannel = (index: number) => {
    setSettings((prev) => ({
      ...prev,
      channels: prev.channels.filter((_, i) => i !== index),
    }));
  };

  const handleAddChannel = () => {
    const newId = `channel_${Date.now()}`;
    const newChannel: ManualPaymentChannel = {
      id: newId,
      type: 'instapay',
      nameAr: 'قناة تحويل جديدة',
      nameEn: 'New Transfer Channel',
      accountIdentifier: '',
      accountHolderName: 'عيادات نوتري شفت',
      instructionsAr: 'قم بالتحويل إلى العنوان أو الحساب الموضح أعلاه',
      instructionsEn: 'Transfer to the account indicated above',
      active: true,
      displayOrder: settings.channels.length + 1,
    };

    setSettings((prev) => ({
      ...prev,
      channels: [...prev.channels, newChannel],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateManualPaymentSettingsAction(settings);
      if (res.success) {
        setFeedback({
          type: 'success',
          message: SETTINGS_COPY.manualPayments.saveSuccess,
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل حفظ إعدادات الدفع اليدوي.',
        });
      }
    });
  };

  return (
    <Card className="border-slate-200/90 shadow-xs">
      <CardHeader className="pb-4 border-b border-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-slate-900">
                {SETTINGS_COPY.manualPayments.title}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                {SETTINGS_COPY.manualPayments.desc}
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">
              {SETTINGS_COPY.manualPayments.enableAdvancePayments}
            </span>
            <Switch
              checked={settings.enabled}
              onCheckedChange={(checked) => setSettings((prev) => ({ ...prev, enabled: checked }))}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5 space-y-5">
        {feedback && (
          <div
            className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-800 border border-red-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="space-y-4">
          {settings.channels.map((channel, idx) => (
            <div
              key={channel.id || idx}
              className={`p-4 rounded-2xl border transition-all ${
                channel.active
                  ? 'bg-white border-slate-200 shadow-2xs'
                  : 'bg-slate-50 border-slate-200/60 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] uppercase bg-purple-50 text-purple-700 border-purple-200"
                  >
                    {channel.type}
                  </Badge>
                  <span className="font-bold text-xs text-slate-800">{channel.nameAr}</span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">
                      {SETTINGS_COPY.manualPayments.activeToggle}
                    </span>
                    <Switch
                      checked={channel.active}
                      onCheckedChange={() => handleToggleChannel(idx)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveChannel(idx)}
                    className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-3.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {SETTINGS_COPY.manualPayments.channelNameLabel}
                  </label>
                  <Input
                    value={channel.nameAr}
                    onChange={(e) => handleUpdateChannel(idx, 'nameAr', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {SETTINGS_COPY.manualPayments.accountIdentifierLabel}
                  </label>
                  <Input
                    value={channel.accountIdentifier}
                    onChange={(e) => handleUpdateChannel(idx, 'accountIdentifier', e.target.value)}
                    placeholder={SETTINGS_COPY.manualPayments.accountIdentifierPlaceholder}
                    className="h-9 text-xs font-mono text-left rtl:text-right"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {SETTINGS_COPY.manualPayments.accountHolderLabel}
                  </label>
                  <Input
                    value={channel.accountHolderName}
                    onChange={(e) => handleUpdateChannel(idx, 'accountHolderName', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                <div className="space-y-1 md:col-span-2 lg:col-span-2">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {SETTINGS_COPY.manualPayments.paymentUrlLabel}
                  </label>
                  <Input
                    value={channel.paymentUrl ?? ''}
                    onChange={(e) =>
                      handleUpdateChannel(idx, 'paymentUrl', e.target.value.trim() || undefined)
                    }
                    placeholder="https://ipn.eg/S/..."
                    className="h-9 text-xs font-mono text-left rtl:text-right"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {SETTINGS_COPY.manualPayments.qrCodeUrlLabel}
                  </label>
                  <Input
                    value={channel.qrCodeUrl ?? ''}
                    onChange={(e) =>
                      handleUpdateChannel(idx, 'qrCodeUrl', e.target.value.trim() || undefined)
                    }
                    placeholder="/images/payments/instapay-qr.jpg"
                    className="h-9 text-xs font-mono text-left rtl:text-right"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-1 md:col-span-2 lg:col-span-3">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {SETTINGS_COPY.manualPayments.instructionsLabel}
                  </label>
                  <Input
                    value={channel.instructionsAr}
                    onChange={(e) => handleUpdateChannel(idx, 'instructionsAr', e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="outline"
            onClick={handleAddChannel}
            className="w-full h-10 border-dashed border-slate-300 text-slate-600 hover:text-purple-700 hover:border-purple-300 gap-1.5 text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>{SETTINGS_COPY.manualPayments.addChannelBtn}</span>
          </Button>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <Button
            type="button"
            onClick={handleSave}
            disabled={isPending}
            className="gap-2 font-bold px-6 h-10 bg-purple-600 hover:bg-purple-700 text-white shadow-xs"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>حفظ قنوات الدفع اليدوي</span>
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
