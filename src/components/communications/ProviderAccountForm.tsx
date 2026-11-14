'use client';

import React, { useState } from 'react';
import { X, Key, ShieldCheck, Server } from 'lucide-react';
import {
  saveProviderAccountAction,
  updateProviderAccountAction,
} from '@/actions/communications';
import {
  buildInitialProviderConfig,
  getNestedFieldValue,
  PROVIDER_FIELD_SCHEMAS,
  setNestedFieldValue,
  type ProviderField,
} from '@/modules/communications/domain/provider-field-schemas';
import type { ProviderAccountDTO } from '@/modules/communications/domain/provider-account.types';
import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';

interface ProviderAccountFormProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId?: string | null;
  userId?: string | null;
  branchId?: string | null;
  editingAccount?: ProviderAccountDTO | null;
  initialConfig?: Record<string, unknown> | null;
  onSaved?: () => void;
}

const ProviderAccountModalContent: React.FC<Omit<ProviderAccountFormProps, 'isOpen'>> = ({
  onClose,
  tenantId,
  userId,
  branchId,
  editingAccount,
  initialConfig,
  onSaved,
}) => {
  const initialChannel: CommunicationChannel = editingAccount?.channel ?? 'whatsapp';
  const initialProvider: CommunicationProviderType = editingAccount?.providerType ?? 'meta_whatsapp';

  const [channel, setChannel] = useState<CommunicationChannel>(initialChannel);
  const [providerType, setProviderType] = useState<CommunicationProviderType>(initialProvider);
  const [accountName, setAccountName] = useState(editingAccount?.accountName ?? '');
  const [senderIdentity, setSenderIdentity] = useState(editingAccount?.senderIdentity ?? '');
  const [isDefault, setIsDefault] = useState(editingAccount?.isDefault ?? true);
  const [priority, setPriority] = useState(editingAccount?.priority ?? 10);
  const [configValues, setConfigValues] = useState<Record<string, unknown>>(() => {
    if (initialConfig) {
      return buildInitialProviderConfig(initialProvider, initialConfig);
    }
    return editingAccount ? {} : buildInitialProviderConfig(initialProvider);
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableProviders = (
    Object.entries(PROVIDER_FIELD_SCHEMAS) as [CommunicationProviderType, (typeof PROVIDER_FIELD_SCHEMAS)[CommunicationProviderType]][]
  ).filter(([, schema]) => schema.channel === channel);

  const activeSchema = PROVIDER_FIELD_SCHEMAS[providerType];

  const handleFieldChange = (key: string, value: unknown) => {
    setConfigValues((prev) => setNestedFieldValue(prev, key, value));
  };

  const handleProviderChange = (nextProvider: CommunicationProviderType) => {
    setProviderType(nextProvider);
    setConfigValues(editingAccount ? {} : buildInitialProviderConfig(nextProvider));
  };

  const handleChannelChange = (newChannel: CommunicationChannel) => {
    setChannel(newChannel);
    const firstProvider = (
      Object.entries(PROVIDER_FIELD_SCHEMAS) as [CommunicationProviderType, (typeof PROVIDER_FIELD_SCHEMAS)[CommunicationProviderType]][]
    ).find(([, schema]) => schema.channel === newChannel);
    if (firstProvider) {
      setProviderType(firstProvider[0]);
      setConfigValues(editingAccount ? {} : buildInitialProviderConfig(firstProvider[0]));
    } else {
      setConfigValues({});
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      if (editingAccount) {
        const updatePayload: Record<string, unknown> = {
          id: editingAccount.id,
          accountName,
          senderIdentity,
          isDefault,
          priority,
        };
        if (Object.keys(configValues).length > 0) {
          updatePayload.unencryptedConfig = configValues;
        }
        await updateProviderAccountAction(updatePayload);
      } else {
        await saveProviderAccountAction({
          tenantId,
          userId,
          branchId,
          channel,
          providerType,
          accountName,
          senderIdentity,
          unencryptedConfig: configValues,
          isDefault,
          priority,
        });
      }

      onSaved?.();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-background rounded-2xl shadow-2xl border border-border p-6 animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-lg text-foreground">
              {editingAccount
                ? `تعديل مفاتيح حساب: ${editingAccount.accountName}`
                : userId
                ? 'إعداد حساب مخصص للطبيب (Doctor BYOK)'
                : 'ربط مزود خدمة اتصالات جديد'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-4 overflow-y-auto pr-1">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {editingAccount
                ? 'اترك حقول الرموز السرية فارغة إذا كنت تريد الاحتفاظ بالمفاتيح الحالية دون تعديل.'
                : 'يتم تشفير كافة مفاتيح الربط والرموز السرية باستخدام AES-256-GCM فور حفظها.'}
            </span>
          </div>

          {!editingAccount && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">القناة</label>
                <select
                  value={channel}
                  onChange={(e) => handleChannelChange(e.target.value as CommunicationChannel)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
                >
                  <option value="whatsapp">واتساب (WhatsApp)</option>
                  <option value="sms">رسائل نصية (SMS)</option>
                  <option value="email">بريد إلكتروني (Email)</option>
                  <option value="telegram">تيليجرام (Telegram Bot)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">مزود الخدمة</label>
                <select
                  value={providerType}
                  onChange={(e) => handleProviderChange(e.target.value as CommunicationProviderType)}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
                >
                  {availableProviders.map(([typeKey, pSchema]) => (
                    <option key={typeKey} value={typeKey}>
                      {pSchema.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">اسم الحساب التوضيحي</label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="مثال: واتساب العيادة الرئيسي"
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">هوية المرسل (رقم/إيميل)</label>
              <input
                type="text"
                required
                value={senderIdentity}
                onChange={(e) => setSenderIdentity(e.target.value)}
                placeholder="مثال: +201000000000 أو billing@clinic.com"
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
              />
            </div>
          </div>

          {/* Dynamic Configuration Fields from PROVIDER_FIELD_SCHEMAS */}
          {activeSchema && (
            <div className="space-y-3 pt-3 border-t border-border/60">
              <h4 className="text-xs font-bold text-foreground">بيانات الاعتماد وإعدادات المزود:</h4>
              {activeSchema.fields.map((field: ProviderField) => {
                const rawVal = getNestedFieldValue(configValues, field.key);
                const val =
                  rawVal === undefined || rawVal === null
                    ? ''
                    : typeof rawVal === 'boolean'
                      ? rawVal
                      : String(rawVal);
                const isFieldRequired = editingAccount ? false : field.required;

                return (
                  <div key={field.key} className="space-y-1">
                    {field.type === 'boolean' ? (
                      <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground cursor-pointer py-1">
                        <input
                          type="checkbox"
                          checked={
                            typeof rawVal === 'boolean'
                              ? rawVal
                              : !editingAccount && Boolean(field.defaultValue)
                          }
                          onChange={(e) => handleFieldChange(field.key, e.target.checked)}
                          className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                        />
                        <span>{field.label}</span>
                      </label>
                    ) : (
                      <>
                        <label className="text-xs font-semibold text-muted-foreground block">
                          {field.label} {isFieldRequired && <span className="text-red-500">*</span>}
                        </label>

                        {field.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            required={isFieldRequired}
                            value={String(val)}
                            placeholder={field.placeholder}
                            onChange={(e) => handleFieldChange(field.key, e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs font-mono"
                          />
                        ) : field.type === 'select' ? (
                          <select
                            required={isFieldRequired}
                            value={String(val) || (field.options?.[0]?.value ?? '')}
                            onChange={(e) => handleFieldChange(field.key, e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
                          >
                            {field.options?.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={field.type}
                            required={isFieldRequired}
                            value={String(val)}
                            min={field.min}
                            max={field.max}
                            maxLength={field.maxLength}
                            placeholder={field.placeholder}
                            onChange={(e) =>
                              handleFieldChange(
                                field.key,
                                field.type === 'number'
                                  ? e.target.value === ''
                                    ? ''
                                    : Number(e.target.value)
                                  : e.target.value
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
                          />
                        )}
                      </>
                    )}

                    {field.helpText && (
                      <p className="text-[11px] text-muted-foreground/80 leading-normal">
                        {field.helpText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isDefault"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="rounded border-border text-primary focus:ring-primary w-4 h-4"
              />
              <label htmlFor="isDefault" className="text-xs font-medium text-foreground cursor-pointer">
                تعيين كحساب افتراضي لهذه القناة
              </label>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                أولوية التوجيه (Priority)
              </label>
              <input
                type="number"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value) || 10)}
                className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-xs focus:ring-1 focus:ring-primary outline-hidden"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-border shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-muted text-foreground"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 flex items-center gap-1.5 shadow-sm"
            >
              <Server className="w-3.5 h-3.5" />
              {isSubmitting ? 'جاري الحفظ...' : editingAccount ? 'تحديث البيانات' : 'حفظ المزود في الخزنة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const ProviderAccountForm: React.FC<ProviderAccountFormProps> = ({
  isOpen,
  ...rest
}) => {
  if (!isOpen) return null;
  return (
    <ProviderAccountModalContent
      key={rest.editingAccount?.id ?? 'create-new'}
      {...rest}
    />
  );
};
