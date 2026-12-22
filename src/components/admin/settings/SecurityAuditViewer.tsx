'use client';

import React, { useState, useTransition } from 'react';
import {
  History,
  Search,
  RefreshCw,
  Shield,
  AlertTriangle,
  UserCheck,
  UserPlus,
  Key,
  KeyRound,
  Power,
  Terminal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { SecurityAuditItem } from '@/modules/auth/domain/staff-directory.types';

interface SecurityAuditViewerProps {
  initialLogs: SecurityAuditItem[];
}

const AUDIT_EVENT_META: Record<
  string,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  role_policy_updated: {
    label: 'تحديث سياسة دور',
    className: 'bg-purple-100 text-purple-800 border-purple-200',
    icon: Key,
  },
  staff_role_assigned: {
    label: 'تعيين دور موظف',
    className: 'bg-blue-100 text-blue-800 border-blue-200',
    icon: UserCheck,
  },
  staff_created: {
    label: 'إنشاء حساب موظف',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: UserPlus,
  },
  staff_password_reset: {
    label: 'تحديث كلمة مرور موظف',
    className: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    icon: KeyRound,
  },
  staff_status_updated: {
    label: 'تغيير حالة حساب موظف',
    className: 'bg-slate-100 text-slate-800 border-slate-200',
    icon: Power,
  },
  portal_account_provisioned: {
    label: 'توفير حساب بوابة',
    className: 'bg-teal-100 text-teal-800 border-teal-200',
    icon: KeyRound,
  },
  portal_user_status_updated: {
    label: 'تغيير حالة حساب بوابة',
    className: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    icon: Power,
  },
  portal_user_password_reset: {
    label: 'تحديث كلمة مرور بوابة',
    className: 'bg-sky-100 text-sky-800 border-sky-200',
    icon: KeyRound,
  },
  impersonation_started: {
    label: 'بدء وضع المحاكاة',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
    icon: AlertTriangle,
  },
  impersonation_ended: {
    label: 'إنهاء المحاكاة',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    icon: Shield,
  },
};

export function SecurityAuditViewer({ initialLogs }: SecurityAuditViewerProps) {
  const [logs, setLogs] = useState<SecurityAuditItem[]>(initialLogs);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventType, setSelectedEventType] = useState<string>('all');
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleRefresh = () => {
    setRefreshError(null);
    startTransition(async () => {
      try {
        const res = await fetch('/api/admin/security-audit', { cache: 'no-store' });
        const body = (await res.json()) as { logs?: SecurityAuditItem[]; error?: string };
        if (!res.ok || !body.logs) {
          setRefreshError(body.error || 'تعذر تحديث سجل الأمان');
          return;
        }
        setLogs(body.logs);
      } catch {
        setRefreshError('تعذر الاتصال بالخادم لتحديث سجل الأمان');
      }
    });
  };

  const filtered = logs.filter((log) => {
    const matchesSearch =
      log.actorEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.targetId && log.targetId.toLowerCase().includes(searchQuery.toLowerCase())) ||
      log.eventType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = selectedEventType === 'all' || log.eventType === selectedEventType;

    return matchesSearch && matchesType;
  });

  const getEventBadge = (eventType: string) => {
    const meta = AUDIT_EVENT_META[eventType];
    if (!meta) {
      return (
        <Badge variant="outline" className="text-slate-600 border-slate-300">
          {eventType}
        </Badge>
      );
    }
    const Icon = meta.icon;
    return (
      <Badge className={`${meta.className} flex items-center gap-1`}>
        <Icon className="w-3 h-3" />
        <span>{meta.label}</span>
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="relative flex-1 w-full">
          <Search className="absolute right-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="البحث في السجل بواسطة البريد، نوع العملية، أو المعرف..."
            className="w-full pl-3 pr-9 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 transition-all"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <select
            value={selectedEventType}
            onChange={(e) => setSelectedEventType(e.target.value)}
            aria-label="نوع العملية"
            className="text-xs py-1.5 px-3 rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          >
            <option value="all">كل العمليات</option>
            {Object.entries(AUDIT_EVENT_META).map(([eventKey, meta]) => (
              <option key={eventKey} value={eventKey}>
                {meta.label}
              </option>
            ))}
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isPending}
            className="text-xs flex items-center gap-1.5"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 text-purple-600', isPending && 'animate-spin')} />
            <span>تحديث</span>
          </Button>
        </div>
      </div>

      {refreshError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800"
        >
          {refreshError}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="p-12 text-center border-dashed border-slate-200">
          <History className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700">لا توجد سجلات أمان مسجلة</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            تُسجل تلقائياً جميع عمليات تعديل الصلاحيات وتغيير أدوار الطاقم وجلسات المحاكاة في سجل أمان دائم
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => {
            let parsedDetails: Record<string, unknown> | null = null;
            try {
              parsedDetails = JSON.parse(item.details);
            } catch {
              parsedDetails = null;
            }

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs space-y-2 hover:border-purple-200 transition-all"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {getEventBadge(item.eventType)}
                    <span className="text-xs font-mono font-bold text-slate-800">
                      {item.actorEmail}
                    </span>
                    {item.targetId && (
                      <span className="text-[11px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-mono">
                        الهدف: {item.targetId}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-slate-400" dir="ltr">
                    {item.timestamp}
                  </span>
                </div>

                {parsedDetails && (
                  <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100 mt-1">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 mb-1">
                      <Terminal className="w-3 h-3 text-slate-400" />
                      <span>تفاصيل العملية (Payload Diff):</span>
                    </div>
                    <pre
                      className="text-[11px] font-mono text-slate-700 overflow-x-auto whitespace-pre-wrap text-left"
                      dir="ltr"
                    >
                      {JSON.stringify(parsedDetails, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
