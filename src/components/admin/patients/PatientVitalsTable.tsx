import React from 'react';
import { Activity } from 'lucide-react';
import type { VitalSignsDoc } from '@/lib/erpnext/types';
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
import { formatDateDDMMYYYY } from '@/lib/timezone';

export interface PatientVitalsTableProps {
  readonly vitalSigns: readonly VitalSignsDoc[];
}

/**
 * Reusable vital signs and anthropometrics table widget for a single patient.
 */
export function PatientVitalsTable({ vitalSigns }: PatientVitalsTableProps): React.ReactElement {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
        <CardTitle className="text-base text-slate-900 flex items-center gap-2">
          <Activity className="w-5 h-5 text-emerald-600" />
          سجل قياسات الوزن، مؤشر الكتلة (BMI)، ومحيط الخصر
        </CardTitle>
        <Badge variant="default" className="text-xs">
          إجمالي القياسات: {vitalSigns.length}
        </Badge>
      </CardHeader>

      <CardContent className="pt-4">
        {vitalSigns.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            لا توجد قياسات حيوية أو قراءات InBody مسجلة لهذا المريض.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-right py-3 pr-2 font-semibold text-xs">التاريخ</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">الوزن (كجم)</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">الطول (سم)</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">مؤشر الكتلة (BMI)</TableHead>
                  <TableHead className="text-right py-3 font-semibold text-xs">محيط الخصر</TableHead>
                  <TableHead className="text-right py-3 pl-2 font-semibold text-xs">التصنيف الإكلينيكي</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100 font-mono">
                {vitalSigns.map((v) => (
                  <TableRow key={v.name} className="hover:bg-slate-50">
                    <TableCell className="py-3 pr-2 text-slate-700">{formatDateDDMMYYYY(v.signs_date)}</TableCell>
                    <TableCell className="py-3 text-emerald-700 font-bold">{v.weight || '—'}</TableCell>
                    <TableCell className="py-3 text-slate-700">{v.height || '—'}</TableCell>
                    <TableCell className="py-3 text-teal-700 font-medium">{v.bmi ? v.bmi.toFixed(1) : '—'}</TableCell>
                    <TableCell className="py-3 text-slate-700">
                      {v.upper_waist ? `${v.upper_waist} سم` : '—'}
                    </TableCell>
                    <TableCell className="py-3 pl-2 font-sans text-slate-700">
                      {v.bmi_class || v.body_mass_classification || '—'}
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
