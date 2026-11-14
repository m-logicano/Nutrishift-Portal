import React from 'react';
import { History } from 'lucide-react';
import type { AuditEntry } from '@/lib/audit/logger';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface PatientAuditLogTableProps {
  readonly auditLogs: readonly AuditEntry[];
}

/**
 * Reusable administrative audit trail widget for a single patient.
 */
export function PatientAuditLogTable({ auditLogs }: PatientAuditLogTableProps): React.ReactElement {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
        <CardTitle className="text-base text-slate-900 flex items-center gap-2">
          <History className="w-5 h-5 text-cyan-600" />
          سجل التدقيق الإداري والعمليات على ملف المريض
        </CardTitle>
        <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">
          آخر {auditLogs.length} عمليات في Redis
        </Badge>
      </CardHeader>

      <CardContent className="pt-4">
        {auditLogs.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            لا توجد عمليات إدارية مسجلة على هذا الملف بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-right py-3 pr-2 font-semibold text-xs">الوقت</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">المستخدم المسؤول</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">الدور</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">العملية</TableHead>
                  <TableHead className="text-right py-3 pl-2 font-semibold text-xs">التفاصيل</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 font-mono">
                {auditLogs.map((log, idx) => (
                  <TableRow key={idx} className="hover:bg-slate-50">
                    <TableCell className="py-2.5 pr-2 text-slate-500 text-xs">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString('ar-EG') : '—'}
                    </TableCell>
                    <TableCell className="py-2.5 text-slate-900 font-sans text-xs">{log.actor}</TableCell>
                    <TableCell className="py-2.5">
                      <Badge variant="default" className="text-[11px]">
                        {log.actorRole}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-2.5 text-cyan-700 font-sans font-semibold text-xs">{log.action}</TableCell>
                    <TableCell className="py-2.5 pl-2 text-slate-500 font-sans truncate max-w-xs text-xs">
                      {log.metadata ? JSON.stringify(log.metadata) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
