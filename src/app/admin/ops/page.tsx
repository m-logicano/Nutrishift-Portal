import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getNotificationQueue, getPaymentProcessingQueue } from '@/lib/queue/client';
import { getRecentAuditLogs } from '@/lib/audit/logger';
import { redis } from '@/lib/redis/client';
import { formatTime12h } from '@/lib/formatters/time';
import { Activity, Bell, CreditCard, History, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';

function computeWorkerHeartbeatStatus(heartbeat: string): {
  isAlive: boolean;
  lastBeatStr: string;
  stalenessSeconds: number;
} {
  const beatDate = new Date(heartbeat);
  const stalenessSec = Math.round((Date.now() - beatDate.getTime()) / 1000);
  return {
    isAlive: stalenessSec < 120,
    lastBeatStr: formatTime12h(beatDate, { locale: 'ar', showSeconds: true }),
    stalenessSeconds: stalenessSec,
  };
}

export default async function AdminOpsPage() {
  await requireStaff('admin', 'clinic_manager');

  let notificationMetrics: Record<string, number> = { active: 0, completed: 0, failed: 0, delayed: 0, waiting: 0 };
  let paymentMetrics: Record<string, number> = { active: 0, completed: 0, failed: 0, delayed: 0, waiting: 0 };
  let auditLogs: Awaited<ReturnType<typeof getRecentAuditLogs>> = [];
  let workerStatus: { isAlive: boolean; lastBeatStr: string; stalenessSeconds: number } = {
    isAlive: false,
    lastBeatStr: 'غير متوفر',
    stalenessSeconds: 9999,
  };

  try {
    const notifQ = getNotificationQueue();
    const payQ = getPaymentProcessingQueue();

    const [notifCounts, payCounts, logs, heartbeat] = await Promise.all([
      notifQ.getJobCounts('active', 'completed', 'failed', 'delayed', 'waiting'),
      payQ.getJobCounts('active', 'completed', 'failed', 'delayed', 'waiting'),
      getRecentAuditLogs(30),
      redis.get('worker:heartbeat'),
    ]);

    notificationMetrics = notifCounts;
    paymentMetrics = payCounts;
    auditLogs = logs;

    if (heartbeat) {
      workerStatus = computeWorkerHeartbeatStatus(heartbeat);
    }
  } catch (err) {
    console.warn('[Admin Ops Page] Error gathering metrics:', err);
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="w-6 h-6 text-cyan-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              حالة النظام والعمليات (System & Queue Ops)
            </h1>
            <Badge variant="gold" className="text-[11px] px-2 py-0.5">
              BullMQ & Redis
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            مراقبة طوابير المهام الخلفية في BullMQ وسجل النشاطات الإدارية الموثقة في Redis.
          </p>
        </div>

        {/* Worker Status Badge */}
        <div
          className={`px-4 py-2 rounded-xl border flex items-center gap-2.5 text-xs font-semibold shrink-0 ${
            workerStatus.isAlive
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {workerStatus.isAlive ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 animate-pulse" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          )}
          <span>
            {workerStatus.isAlive
              ? `معالج المهام متصل (آخر نبض: ${workerStatus.stalenessSeconds} ثانية)`
              : 'معالج المهام غير متصل أو متوقف'}
          </span>
        </div>
      </div>

      {/* BullMQ Queue Metrics Grid (Canonical shadcn <Card>) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Notifications Queue */}
        <Card className="space-y-4">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-emerald-600" />
              <CardTitle className="text-base text-slate-900">إرسال الإشعارات (Notifications Queue)</CardTitle>
            </div>
            <Badge variant="default" className="text-xs">
              BullMQ Active
            </Badge>
          </CardHeader>

          <CardContent>
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">نشط</div>
                <div className="text-lg font-bold text-teal-700 mt-1">{notificationMetrics.active}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">مكتمل</div>
                <div className="text-lg font-bold text-emerald-700 mt-1">{notificationMetrics.completed}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">فشل</div>
                <div className="text-lg font-bold text-red-700 mt-1">{notificationMetrics.failed}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">بالانتظار</div>
                <div className="text-lg font-bold text-amber-800 mt-1">{notificationMetrics.waiting}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">مؤجل</div>
                <div className="text-lg font-bold text-slate-600 mt-1">{notificationMetrics.delayed}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payment Processing Queue */}
        <Card className="space-y-4">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-amber-600" />
              <CardTitle className="text-base text-slate-900">معالجة المدفوعات (Payments Queue)</CardTitle>
            </div>
            <Badge variant="gold" className="text-xs">
              BullMQ Active
            </Badge>
          </CardHeader>

          <CardContent>
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">نشط</div>
                <div className="text-lg font-bold text-teal-700 mt-1">{paymentMetrics.active}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">مكتمل</div>
                <div className="text-lg font-bold text-emerald-700 mt-1">{paymentMetrics.completed}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">فشل</div>
                <div className="text-lg font-bold text-red-700 mt-1">{paymentMetrics.failed}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">بالانتظار</div>
                <div className="text-lg font-bold text-amber-800 mt-1">{paymentMetrics.waiting}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">مؤجل</div>
                <div className="text-lg font-bold text-slate-600 mt-1">{paymentMetrics.delayed}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Audit Log Stream (Canonical shadcn <Card> & <Table>) */}
      <Card className="space-y-4">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-cyan-600" />
            <CardTitle className="text-lg text-slate-900">سجل العمليات والتدقيق (Audit Trail)</CardTitle>
          </div>
          <Badge variant="outline" className="border-slate-300 text-slate-700 text-xs">
            آخر {auditLogs.length} عمليات مسجلة
          </Badge>
        </CardHeader>

        <CardContent className="pt-2">
          {auditLogs.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-xs">
              لا توجد عمليات مسجلة في الذاكرة حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-right py-3 pr-4 font-semibold text-xs">الوقت</TableHead>
                    <TableHead className="text-right py-3 font-semibold text-xs">المستخدم</TableHead>
                    <TableHead className="text-right py-3 font-semibold text-xs">الدور</TableHead>
                    <TableHead className="text-right py-3 font-semibold text-xs">نوع العملية</TableHead>
                    <TableHead className="text-right py-3 font-semibold text-xs">الهدف</TableHead>
                    <TableHead className="text-right py-3 pl-4 font-semibold text-xs">المعرف</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 font-mono">
                  {auditLogs.map((log, index) => (
                    <TableRow key={index} className="hover:bg-slate-50 transition">
                      <TableCell className="py-2.5 pr-4 text-slate-500 text-xs">
                        {formatTime12h(log.timestamp, { locale: 'ar', showSeconds: true })}
                      </TableCell>
                      <TableCell className="py-2.5 text-slate-900 font-sans text-xs">{log.actor}</TableCell>
                      <TableCell className="py-2.5">
                        <Badge variant="default" className="text-[11px]">
                          {log.actorRole}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-2.5 text-cyan-700 font-sans font-semibold text-xs">{log.action}</TableCell>
                      <TableCell className="py-2.5 text-slate-600 font-sans text-xs">{log.targetType}</TableCell>
                      <TableCell className="py-2.5 pl-4 text-slate-700 text-xs">{log.targetId}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
