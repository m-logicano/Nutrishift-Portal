'use client';

import React, { useState, useTransition, useEffect } from 'react';
import Link from 'next/link';
import { getIntegrationsHealthAction } from '@/actions/admin';
import { AI_CONFIG } from '@/config/ai';
import { AI_COPY_AR } from '@/copy/ai.ar';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  Activity,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Server,
  Database,
  MessagesSquare,
  CreditCard,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface ServiceHealth {
  serviceId: string;
  name: string;
  status: 'healthy' | 'unhealthy';
  latencyMs?: number;
  lastChecked: string;
}

export function IntegrationsHealthCard() {
  const [isPending, startTransition] = useTransition();
  const [services, setServices] = useState<ServiceHealth[]>([
    {
      serviceId: 'erpnext',
      name: 'نظام ERPNext Healthcare v15 REST API',
      status: 'healthy',
      latencyMs: 45,
      lastChecked: new Date().toISOString(),
    },
    {
      serviceId: 'redis',
      name: 'خادم الذاكرة المؤقتة Redis (Cache & Atomic Locks)',
      status: 'healthy',
      latencyMs: 2,
      lastChecked: new Date().toISOString(),
    },
  ]);

  const refreshHealth = () => {
    startTransition(async () => {
      const res = await getIntegrationsHealthAction();
      if (res.success && res.services) {
        setServices(res.services as ServiceHealth[]);
      }
    });
  };

  useEffect(() => {
    refreshHealth();
  }, []);

  return (
    <div className="space-y-6">
      {/* 1. Core Services Live Status */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-600" />
                <span>حالة الاتصال والخدمات الأساسية الحية</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-1">
                المراقبة الفورية للاتصال بقواعد البيانات وخوادم التكامل الخاصة بالعيادة.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshHealth}
              disabled={isPending}
              className="gap-1.5 shadow-2xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
              <span>فحص الاتصال الآن</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-6 space-y-3">
          {services.map((svc) => (
            <div
              key={svc.serviceId}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 gap-3"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    svc.serviceId === 'erpnext'
                      ? 'bg-purple-100 text-purple-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {svc.serviceId === 'erpnext' ? (
                    <Server className="w-5 h-5" />
                  ) : (
                    <Database className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-800">{svc.name}</h4>
                  <p className="text-[11px] text-slate-400">
                    آخر استجابة: {svc.latencyMs}ms | تم الفحص:{' '}
                    {new Date(svc.lastChecked).toLocaleTimeString('ar-EG')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                {svc.status === 'healthy' ? (
                  <Badge variant="outline" className="text-emerald-700 bg-emerald-50 border-emerald-200 text-xs gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>متصل ويعمل بكفاءة</span>
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="text-xs gap-1">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>فشل الاتصال</span>
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 2. Communication Vault Portal Card */}
      <Card className="border-blue-200 bg-blue-50/20">
        <CardHeader className="pb-3 border-b border-blue-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                <MessagesSquare className="w-5 h-5 text-blue-600" />
                <span>{SETTINGS_COPY.integrations.communicationsVault}</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1">
                {SETTINGS_COPY.integrations.communicationsVaultDesc}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              asChild
              size="sm"
              className="gap-1.5 border-blue-200 text-blue-700 hover:bg-blue-50 shadow-2xs shrink-0"
            >
              <Link href="/admin/communications/providers">
                <MessagesSquare className="w-4 h-4" />
                <span>{SETTINGS_COPY.integrations.openVault}</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* 3. Payment Gateways Card */}
      <Card className="border-emerald-200 bg-emerald-50/20">
        <CardHeader className="pb-3 border-b border-emerald-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-600" />
                <span>{SETTINGS_COPY.integrations.paymentGateways}</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1">
                {SETTINGS_COPY.integrations.paymentGatewaysDesc}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              asChild
              size="sm"
              className="gap-1.5 border-emerald-200 text-emerald-700 hover:bg-emerald-50 shadow-2xs shrink-0"
            >
              <Link href="/admin/financial/invoices">
                <CreditCard className="w-4 h-4" />
                <span>مركز الفواتير والخزينة</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* 4. Dynamic AI Platform Gateway Card */}
      <Card className="border-[#C59B48]/40 bg-[#F9F8F6]">
        <CardHeader className="pb-3 border-b border-[#C59B48]/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base text-[#1C3B2B] flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C59B48]" />
                <span>{AI_COPY_AR.title}</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1">
                {AI_COPY_AR.subtitle}
              </CardDescription>
            </div>
            <Button
              variant="outline"
              asChild
              size="sm"
              className="gap-1.5 border-[#C59B48]/50 text-[#1C3B2B] hover:bg-[#C59B48]/10 shadow-2xs shrink-0"
            >
              <Link href={AI_CONFIG.routes.accounts}>
                <Sparkles className="w-4 h-4 text-[#C59B48]" />
                <span>{AI_COPY_AR.nav.accounts}</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
