'use client';

import React, { useState, useTransition } from 'react';
import { resyncClinicConfigAction } from '@/actions/admin';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings.types';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  Code2,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
  CheckCircle,
  Database,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Props {
  initialDefaults: ClinicDefaults;
}

export function SystemDiagnosticsCard({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [currentDefaults, setCurrentDefaults] = useState<ClinicDefaults>(initialDefaults);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleResync = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await resyncClinicConfigAction();
      if (res.success && res.defaults) {
        setCurrentDefaults(res.defaults);
        setFeedback({
          type: 'success',
          message: SETTINGS_COPY.systemDiagnostics.resyncSuccess,
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشلت إعادة المزامنة من ERPNext.',
        });
      }
    });
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(currentDefaults, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Control Banner */}
      <Card className="border-purple-200 bg-purple-50/20">
        <CardHeader className="pb-3 border-b border-purple-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base text-slate-900 flex items-center gap-2">
                <Database className="w-5 h-5 text-purple-600" />
                <span>إدارة كاش الذاكرة والتزامن مع ERPNext</span>
              </CardTitle>
              <CardDescription className="text-xs text-slate-600 mt-1">
                تفريغ مفاتيح الذاكرة المؤقتة Redis (clinic:defaults) وإعادة القراءة الحية من وثيقة الملاحظة في ERPNext.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="default"
                size="sm"
                onClick={handleResync}
                disabled={isPending}
                className="gap-1.5 shadow-2xs font-semibold"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
                <span>{SETTINGS_COPY.systemDiagnostics.resyncButton}</span>
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Live JSON Inspector Card */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <Code2 className="w-4 h-4 text-purple-600" />
              <span>{SETTINGS_COPY.systemDiagnostics.jsonPreview}</span>
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs text-slate-500 font-mono">
                Note: nutrishift_clinic_defaults
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyJson}
                className="gap-1.5 text-xs h-7 px-2.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'تم النسخ' : 'نسخ JSON'}</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          <pre
            className="p-4 rounded-xl bg-slate-900 text-emerald-300 text-xs font-mono overflow-x-auto border border-slate-800 text-left max-h-[600px] no-scrollbar"
            dir="ltr"
          >
            {JSON.stringify(currentDefaults, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
