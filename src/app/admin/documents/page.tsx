import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { listVaultDocuments } from '@/modules/admin/document-vault';
import { UploadDocumentForm } from '@/components/admin/UploadDocumentForm';
import { ApproveDocumentBtn } from '@/components/admin/ApproveDocumentBtn';
import { FileText, ExternalLink, Clock, FolderLock, Sparkles } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';

export default async function DocumentVaultPage() {
  await requireStaff('admin', 'receptionist', 'dietitian');

  const [defaults, documents] = await Promise.all([
    getClinicDefaults(),
    listVaultDocuments(),
  ]);

  return (
    <div className="space-y-8">
      {/* 1. Page Header with Clinical Identity */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center shrink-0">
              <FolderLock className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              خزينة الخطط والمستندات المركزية
            </h1>
            <Badge variant="gold" className="text-[11px] px-2.5 py-0.5 font-bold shadow-2xs">
              ERPNext Vault
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-3xl">
            إدارة وتدقيق الخطط الغذائية الواردة من التطبيق الخارجي أو المرفوعة يدوياً بواسطة الفريق الطبي، مع مزامنة فورية على ملف المريض.
          </p>
        </div>
      </div>

      {/* 2. Manual Upload & Injection Card */}
      <UploadDocumentForm categories={defaults.documentCategories} />

      {/* 3. Documents Vault Table Card */}
      <Card className="bg-white border-slate-200/90 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 p-6 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600" />
              <span>المستندات المحفوظة بالخزينة</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 mt-1 leading-relaxed">
              جميع الملفات مرتبطة مباشرة بسجلات المرضى والخطط الإكلينيكية في ERPNext.
            </CardDescription>
          </div>
          <Badge variant="gold" className="text-xs px-3 py-1 font-mono">
            {documents.length} مستندات
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {documents.length === 0 ? (
            <div className="text-center py-16 px-4 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <FileText className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="font-bold text-slate-700 text-sm">لا توجد مستندات مسجلة في الخزينة حتى الآن</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  يمكنك استخدام النموذج أعلاه لإرفاق أول خطة علاجية أو فحص مخبري وربطه بملف المريض فوراً.
                </p>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/70">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-right py-3.5 pr-6 font-semibold text-xs text-slate-600">اسم الملف</TableHead>
                    <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">معرف المريض</TableHead>
                    <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">التصنيف</TableHead>
                    <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">الحالة</TableHead>
                    <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">تاريخ الإيداع</TableHead>
                    <TableHead className="text-left py-3.5 pl-6 font-semibold text-xs text-slate-600">الإجراء</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {documents.map((doc) => (
                    <TableRow key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                      <TableCell className="py-4 pr-6">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="font-semibold text-slate-900 text-sm">{doc.fileName}</span>
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-400 hover:text-emerald-600 transition p-1 hover:bg-emerald-50 rounded-md"
                            title="فتح الرابط في نافذة جديدة"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </TableCell>

                      <TableCell className="py-4 font-mono text-emerald-700 font-semibold text-xs">
                        {doc.patientId}
                      </TableCell>

                      <TableCell className="py-4">
                        <Badge variant="outline" className="border-slate-200 text-slate-700 text-xs px-2 py-0.5">
                          {doc.fileCategory}
                        </Badge>
                      </TableCell>

                      <TableCell className="py-4">
                        {doc.status === 'approved' ? (
                          <Badge variant="default" className="text-xs px-2.5 py-0.5">
                            معتمد ونشط
                          </Badge>
                        ) : (
                          <Badge variant="gold" className="text-xs px-2.5 py-0.5">
                            بانتظار المراجعة
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="py-4 text-xs text-slate-500 font-mono">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{new Date(doc.creation).toLocaleDateString('ar-EG')}</span>
                        </div>
                      </TableCell>

                      <TableCell className="py-4 pl-6 text-left">
                        {doc.status === 'pending_review' ? (
                          <ApproveDocumentBtn documentId={doc.id} patientId={doc.patientId} />
                        ) : (
                          <span className="text-xs text-slate-400 font-mono">—</span>
                        )}
                      </TableCell>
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
