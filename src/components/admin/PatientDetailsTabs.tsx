'use client';

import React from 'react';
import {
  CalendarDays,
  FileText,
  Activity,
  Receipt,
  History,
  Clock,
  Download,
  FileCheck2,
} from 'lucide-react';
import type {
  AppointmentDoc,
  VitalSignsDoc,
  ClinicalFile,
  SalesInvoiceDoc,
} from '@/lib/erpnext/types';
import type { AuditEntry } from '@/lib/audit/logger';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatTime12h } from '@/lib/formatters/time';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';

interface PatientDetailsTabsProps {
  patientId: string;
  appointments: AppointmentDoc[];
  vitalSigns: VitalSignsDoc[];
  files: ClinicalFile[];
  invoices: SalesInvoiceDoc[];
  auditLogs: AuditEntry[];
}

export function PatientDetailsTabs({
  patientId,
  appointments,
  vitalSigns,
  files,
  invoices,
  auditLogs,
}: PatientDetailsTabsProps) {
  return (
    <Tabs defaultValue="appointments" className="space-y-6">
      {/* Tabs Navigation List */}
      <TabsList
        dir="rtl"
        className="w-full justify-start h-auto p-1.5 bg-slate-100 border border-slate-200/80 rounded-2xl overflow-x-auto shadow-inner gap-1.5"
      >
        <TabsTrigger
          value="appointments"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-emerald-800 text-slate-600 transition shrink-0"
        >
          <CalendarDays className="w-4 h-4 text-emerald-600" />
          <span>المواعيد ({appointments.length})</span>
        </TabsTrigger>

        <TabsTrigger
          value="documents"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-emerald-800 text-slate-600 transition shrink-0"
        >
          <FileText className="w-4 h-4 text-amber-600" />
          <span>الخطط والملفات ({files.length})</span>
        </TabsTrigger>

        <TabsTrigger
          value="vitals"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-emerald-800 text-slate-600 transition shrink-0"
        >
          <Activity className="w-4 h-4 text-teal-600" />
          <span>القياسات الحيوية ({vitalSigns.length})</span>
        </TabsTrigger>

        <TabsTrigger
          value="invoices"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-emerald-800 text-slate-600 transition shrink-0"
        >
          <Receipt className="w-4 h-4 text-purple-600" />
          <span>الفواتير والمدفوعات ({invoices.length})</span>
        </TabsTrigger>

        <TabsTrigger
          value="audit"
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-emerald-800 text-slate-600 transition shrink-0"
        >
          <History className="w-4 h-4 text-cyan-600" />
          <span>سجل العمليات ({auditLogs.length})</span>
        </TabsTrigger>
      </TabsList>

      {/* Tab 1: Appointments */}
      <TabsContent value="appointments" className="focus:outline-none">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <CardTitle className="text-base text-slate-900 flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-teal-600" />
              سجل مواعيد وكشوفات المريض
            </CardTitle>
            <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">
              إجمالي: {appointments.length}
            </Badge>
          </CardHeader>

          <CardContent className="pt-4">
            {appointments.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                لا توجد مواعيد مسجلة لهذا المريض حتى الآن.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {appointments.map((appt) => (
                  <div
                    key={appt.name}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">
                          {appt.appointment_date || appt.encounter_date || 'تاريخ غير محدد'}
                        </span>
                        <span className="text-xs font-mono text-slate-400">({appt.name})</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1 text-emerald-700 font-medium">
                          <Clock className="w-3.5 h-3.5 text-emerald-600" />
                          {formatTime12h(appt.appointment_time || appt.encounter_time, { locale: 'ar' })}
                        </span>
                        <span>•</span>
                        <span>{appt.practitioner_name || 'طبيب استشاري'}</span>
                        {appt.notes && <span>• {appt.notes}</span>}
                      </div>
                    </div>

                    <div>
                      {appt.status === 'Scheduled' && (
                        <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                          مجدول
                        </Badge>
                      )}
                      {appt.status === 'Checked In' && (
                        <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                          تم الحضور
                        </Badge>
                      )}
                      {appt.status === 'Closed' && (
                        <Badge variant="outline" className="text-xs bg-slate-100 text-slate-600 border-slate-200">
                          مكتمل
                        </Badge>
                      )}
                      {appt.status === 'Cancelled' && (
                        <Badge variant="outline" className="text-xs bg-red-50 text-red-600 border-red-200">
                          ملغي
                        </Badge>
                      )}
                      {appt.status === 'No-Show' && (
                        <Badge variant="outline" className="text-xs bg-rose-50 text-rose-700 border-rose-200">
                          غياب (No-Show)
                        </Badge>
                      )}
                      {appt.status === 'Rescheduled' && (
                        <Badge variant="outline" className="text-xs bg-indigo-50 text-indigo-700 border-indigo-200">
                          معاد جدولته
                        </Badge>
                      )}
                      {!['Scheduled', 'Checked In', 'Closed', 'Cancelled', 'No-Show', 'Rescheduled'].includes(appt.status) && (
                        <Badge variant="secondary" className="text-xs">
                          {appt.status}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Tab 2: Documents & Diet Plans */}
      <TabsContent value="documents" className="focus:outline-none">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <CardTitle className="text-base text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-amber-600" />
              الخطط الغذائية والملفات الإكلينيكية
            </CardTitle>
            <Badge variant="gold" className="text-xs">
              إجمالي: {files.length}
            </Badge>
          </CardHeader>

          <CardContent className="pt-4">
            {files.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                لم يتم رفع أي مستندات أو أنظمة غذائية لهذا المريض.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {files.map((file) => (
                  <div
                    key={file.name}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="font-semibold text-sm text-slate-900 truncate">
                        {file.file_name}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <Badge variant="gold" className="text-[10px]">
                          {file.file_category || 'مستند عام'}
                        </Badge>
                        {file.creation && (
                          <span>{new Date(file.creation).toLocaleDateString('ar-EG')}</span>
                        )}
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      size="icon"
                      asChild
                      className="hover:bg-emerald-600 hover:text-white shrink-0"
                      title="تحميل / معاينة الملف"
                    >
                      <a href={`/api/storage/files/${encodeURIComponent(file.name)}?action=view`} target="_blank" rel="noopener noreferrer">
                        <Download className="w-4 h-4" />
                      </a>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Tab 3: Vital Signs */}
      <TabsContent value="vitals" className="focus:outline-none">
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
                        <TableCell className="py-3 pr-2 text-slate-700">{v.signs_date}</TableCell>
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
      </TabsContent>

      {/* Tab 4: Invoices & Billing */}
      <TabsContent value="invoices" className="focus:outline-none">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <CardTitle className="text-base text-slate-900 flex items-center gap-2">
              <Receipt className="w-5 h-5 text-purple-600" />
              سجل الفواتير والاشتراكات في ERPNext
            </CardTitle>
            <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">
              إجمالي الفواتير: {invoices.length}
            </Badge>
          </CardHeader>

          <CardContent className="pt-4">
            {invoices.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                لا توجد فواتير مبيعات مسجلة في ERPNext لهذا العميل.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <div
                    key={inv.name}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">{inv.name}</span>
                        <span className="text-xs text-slate-400">({inv.posting_date})</span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {inv.items?.map((it) => it.item_name || it.item_code).join(', ') || 'خدمة تغذية'}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-bold text-amber-800 font-mono">
                        {inv.grand_total} {inv.currency}
                      </span>
                      <Badge variant="secondary" className="text-slate-700">
                        {inv.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>

      {/* Tab 5: Audit Log */}
      <TabsContent value="audit" className="focus:outline-none">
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
      </TabsContent>
    </Tabs>
  );
}
