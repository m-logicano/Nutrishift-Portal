import React from 'react';
import { History } from 'lucide-react';
import type { AuditEntry } from '@/lib/audit/logger';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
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
  readonly locale: AdminUiLocale;
}

/**
 * Reusable administrative audit trail widget for a single patient.
 */
export function PatientAuditLogTable({
  auditLogs,
  locale,
}: PatientAuditLogTableProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.audit;
  const intlLocale = LOCALE_CONFIG.intlByUiLocale[locale];

  return (
    <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-700 shrink-0">
            <History className="w-4 h-4" />
          </div>
          <CardTitle className="text-sm font-extrabold text-slate-900">{copy.title}</CardTitle>
        </div>
        <Badge variant="outline" className="text-xs font-mono font-bold bg-white text-slate-700 border-slate-200">
          {copy.countBadge(auditLogs.length)}
        </Badge>
      </CardHeader>

      <CardContent className="p-5">
        {auditLogs.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
            <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
              <History className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.emptyDescription}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <Table>
              <TableHeader className="bg-slate-50/90">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-start py-3 ps-4 font-extrabold text-xs text-slate-800">{copy.columns.timestamp}</TableHead>
                  <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.actor}</TableHead>
                  <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.role}</TableHead>
                  <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.action}</TableHead>
                  <TableHead className="text-start py-3 pe-4 font-extrabold text-xs text-slate-800">{copy.columns.details}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 font-mono">
                {auditLogs.map((log, idx) => (
                  <TableRow key={`${log.timestamp ?? 'no-ts'}-${log.actor}-${log.action}-${idx}`} className="hover:bg-cyan-50/20">
                    <TableCell className="py-3 ps-4 text-slate-500 text-xs">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString(intlLocale) : '—'}
                    </TableCell>
                    <TableCell className="py-3 text-slate-900 font-sans font-semibold text-xs">{log.actor}</TableCell>
                    <TableCell className="py-3">
                      <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-700 border-slate-200">
                        {log.actorRole}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 text-cyan-800 font-sans font-bold text-xs">{log.action}</TableCell>
                    <TableCell className="py-3 pl-4 text-slate-500 font-sans truncate max-w-xs text-xs">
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
