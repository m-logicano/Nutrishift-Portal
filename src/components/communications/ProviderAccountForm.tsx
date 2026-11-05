'use client';

import React, { useState } from 'react';
import { X, Key, ShieldCheck, Check, Server } from 'lucide-react';
import { saveProviderAccountAction } from '@/actions/communications';

interface ProviderAccountFormProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId?: string | null;
  userId?: string | null;
  onSaved?: () => void;
}

export const ProviderAccountForm: React.FC<ProviderAccountFormProps> = ({
  isOpen,
  onClose,
  tenantId,
  userId,
  onSaved,
}) => {
  const [channel, setChannel] = useState<'whatsapp' | 'sms' | 'email'>('whatsapp');
  const [providerType, setProviderType] = useState('meta_whatsapp');
  const [accountName, setAccountName] = useState('');
  const [senderIdentity, setSenderIdentity] = useState('');
  const [isDefault, setIsDefault] = useState(true);

  // Dynamic config fields
  const [metaPhoneId, setMetaPhoneId] = useState('');
  const [metaWabaId, setMetaWabaId] = useState('');
  const [metaAccessToken, setMetaAccessToken] = useState('');

  const [twilioSid, setTwilioSid] = useState('');
  const [twilioAuthToken, setTwilioAuthToken] = useState('');

  const [resendApiKey, setResendApiKey] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    let config: Record<string, unknown> = {};
    if (providerType === 'meta_whatsapp') {
      config = {
        phoneNumberId: metaPhoneId,
        wabaId: metaWabaId,
        accessToken: metaAccessToken,
      };
    } else if (providerType === 'twilio_sms' || providerType === 'twilio_whatsapp') {
      config = {
        accountSid: twilioSid,
        authToken: twilioAuthToken,
        fromNumber: senderIdentity,
      };
    } else if (providerType === 'resend') {
      config = {
        apiKey: resendApiKey,
        fromEmail: senderIdentity,
        fromName: accountName,
      };
    }

    try {
      const res = await saveProviderAccountAction({
        tenantId,
        userId,
        channel,
        providerType,
        accountName,
        senderIdentity,
        unencryptedConfig: config,
        isDefault,
      });

      if (res.success) {
        onSaved?.();
        onClose();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-background rounded-2xl shadow-2xl border border-border p-6 animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-lg text-foreground">
              {userId ? 'إعداد حساب مخصص للطبيب (BYOK)' : 'ربط مزود خدمة اتصالات جديد'}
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

        <form onSubmit={handleSubmit} className="py-4 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>يتم تشفير كافة مفاتيح الربط والرموز السرية باستخدام AES-256-GCM فور حفظها.</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">القناة</label>
              <select
                value={channel}
                onChange={(e) => {
                  const ch = e.target.value as 'whatsapp' | 'sms' | 'email';
                  setChannel(ch);
                  if (ch === 'whatsapp') setProviderType('meta_whatsapp');
                  if (ch === 'sms') setProviderType('twilio_sms');
                  if (ch === 'email') setProviderType('resend');
                }}
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
              >
                <option value="whatsapp">واتساب (WhatsApp)</option>
                <option value="sms">رسائل نصية (SMS)</option>
                <option value="email">بريد إلكتروني (Email)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">مزود الخدمة</label>
              <select
                value={providerType}
                onChange={(e) => setProviderType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
              >
                {channel === 'whatsapp' && (
                  <>
                    <option value="meta_whatsapp">Meta WhatsApp Cloud API</option>
                    <option value="twilio_whatsapp">Twilio WhatsApp</option>
                  </>
                )}
                {channel === 'sms' && (
                  <>
                    <option value="twilio_sms">Twilio SMS</option>
                    <option value="infobip">Infobip SMS</option>
                    <option value="unifonic">Unifonic SMS</option>
                  </>
                )}
                {channel === 'email' && (
                  <>
                    <option value="resend">Resend</option>
                    <option value="smtp">Custom SMTP Server</option>
                  </>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">اسم الحساب التوضيحي</label>
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="مثال: واتساب د. سارة"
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

          {/* Dynamic Provider Credentials Fields */}
          {providerType === 'meta_whatsapp' && (
            <div className="space-y-3 pt-2 border-t border-border/60">
              <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-primary" />
                بيانات اعتماد Meta Cloud API
              </h4>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Phone Number ID</label>
                <input
                  type="text"
                  required
                  value={metaPhoneId}
                  onChange={(e) => setMetaPhoneId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-border bg-background text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">WhatsApp Business Account ID (WABA)</label>
                <input
                  type="text"
                  required
                  value={metaWabaId}
                  onChange={(e) => setMetaWabaId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-border bg-background text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Permanent Access Token</label>
                <input
                  type="password"
                  required
                  value={metaAccessToken}
                  onChange={(e) => setMetaAccessToken(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-border bg-background text-sm font-mono"
                />
              </div>
            </div>
          )}

          {(providerType === 'twilio_sms' || providerType === 'twilio_whatsapp') && (
            <div className="space-y-3 pt-2 border-t border-border/60">
              <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-primary" />
                بيانات اعتماد Twilio
              </h4>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Account SID (AC...)</label>
                <input
                  type="text"
                  required
                  value={twilioSid}
                  onChange={(e) => setTwilioSid(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-border bg-background text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Auth Token</label>
                <input
                  type="password"
                  required
                  value={twilioAuthToken}
                  onChange={(e) => setTwilioAuthToken(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-border bg-background text-sm font-mono"
                />
              </div>
            </div>
          )}

          {providerType === 'resend' && (
            <div className="space-y-3 pt-2 border-t border-border/60">
              <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-primary" />
                بيانات اعتماد Resend
              </h4>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">Resend API Key (re_...)</label>
                <input
                  type="password"
                  required
                  value={resendApiKey}
                  onChange={(e) => setResendApiKey(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-border bg-background text-sm font-mono"
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="isDefault"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary"
            />
            <label htmlFor="isDefault" className="text-xs text-foreground cursor-pointer font-medium">
              تعيين كحساب افتراضي لهذه القناة
            </label>
          </div>

          <div className="pt-4 border-t border-border flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-xl hover:bg-muted text-muted-foreground"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow-sm"
            >
              <Check className="w-4 h-4" />
              {isSubmitting ? 'جاري التحقق والتشفير...' : 'حفظ وتأمين الحساب'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
