'use client';

import React, { useState } from 'react';
import type { ProviderAccountDTO } from '@/modules/communications/domain/provider-account.types';
import { ProviderAccountForm } from '@/components/communications/ProviderAccountForm';
import { testProviderAccountHealthAction } from '@/actions/communications';
import {
  Server,
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Activity,
  MessageSquare,
  Smartphone,
  Mail,
} from 'lucide-react';

interface ProviderAccountsViewProps {
  tenantId: string;
  initialAccounts: ProviderAccountDTO[];
}

export const ProviderAccountsView: React.FC<ProviderAccountsViewProps> = ({
  tenantId,
  initialAccounts,
}) => {
  const [accounts, setAccounts] = useState<ProviderAccountDTO[]>(initialAccounts);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const handleTestHealth = async (id: string) => {
    setTestingId(id);
    try {
      const res = await testProviderAccountHealthAction(id);
      setAccounts((prev) =>
        prev.map((acc) =>
          acc.id === id
            ? { ...acc, healthStatus: res.isHealthy ? 'healthy' : 'failing' }
            : acc
        )
      );
    } finally {
      setTestingId(null);
    }
  };

  const getChannelIcon = (ch: string) => {
    switch (ch) {
      case 'whatsapp':
        return <MessageSquare className="w-5 h-5 text-emerald-500" />;
      case 'sms':
        return <Smartphone className="w-5 h-5 text-blue-500" />;
      case 'email':
        return <Mail className="w-5 h-5 text-amber-500" />;
      default:
        return <Server className="w-5 h-5 text-primary" />;
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">بوابات التواصل وحسابات الربط (BYOK)</h1>
          <p className="text-sm text-muted-foreground mt-1">
            إدارة مفاتيح الربط الخارجية المشفرة للعيادة والأطباء مع ميزة التحويل التلقائي عند الأعطال.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsFormOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center gap-2 hover:bg-primary/90 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          إضافة حساب مزود جديد
        </button>
      </div>

      {/* Security Status Banner */}
      <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500 text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-semibold text-sm text-emerald-900 dark:text-emerald-200">
              خزنة التشفير الموثوقة (AES-256-GCM) مفعلة
            </h4>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
              كافة البيانات الحساسة يتم عزلها وحمايتها على مستوى العيادة بشكل مشفر تماماً.
            </p>
          </div>
        </div>
        <span className="text-xs font-mono font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/50 px-3 py-1 rounded-full">
          AAD Isolation: {tenantId}
        </span>
      </div>

      {/* Provider Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.length === 0 ? (
          <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-2xl">
            <Server className="w-8 h-8 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-semibold">لم يتم إعداد أي حسابات تواصل مخصصة بعد</p>
            <p className="text-xs mt-1">
              يتم حالياً الاعتماد على الحسابات الافتراضية للمنصة (Platform Default).
            </p>
          </div>
        ) : (
          accounts.map((acc) => (
            <div
              key={acc.id}
              className="p-5 rounded-2xl border border-border bg-card shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-muted/60">{getChannelIcon(acc.channel)}</div>
                    <div>
                      <h3 className="font-bold text-sm text-foreground">{acc.accountName}</h3>
                      <span className="text-xs text-muted-foreground capitalize">
                        {acc.providerType.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  {acc.isDefault && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary">
                      افتراضي
                    </span>
                  )}
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>المرسل:</span>
                    <span className="font-mono text-foreground font-medium">{acc.senderIdentity}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>حالة الاتصال:</span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      {acc.healthStatus === 'healthy' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">سليم وجاهز</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                          <span className="text-red-600 dark:text-red-400">بحاجة للمراجعة</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-border flex justify-end">
                <button
                  type="button"
                  onClick={() => handleTestHealth(acc.id)}
                  disabled={testingId === acc.id}
                  className="px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-muted flex items-center gap-1.5 transition-colors"
                >
                  <Activity className="w-3.5 h-3.5 text-primary" />
                  {testingId === acc.id ? 'جاري الفحص...' : 'فحص الاتصال'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <ProviderAccountForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        tenantId={tenantId}
        onSaved={() => {
          // Re-fetch or refresh
        }}
      />
    </div>
  );
};
