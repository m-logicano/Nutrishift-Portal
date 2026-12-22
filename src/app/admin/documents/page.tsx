import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { mergeCanonicalDocumentCategories } from '@/config/storage';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import { listVaultDocuments } from '@/modules/admin/document-vault';
import { UploadDocumentForm } from '@/components/admin/UploadDocumentForm';
import { DocumentsVaultTable } from '@/components/admin/DocumentsVaultTable';
import { FileText, FolderLock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { STORAGE_COPY } from '@/copy/storage';

// Matches STORAGE_CONFIG.ERPNEXT.ROUTE_MAX_DURATION_SECONDS (Next.js requires a static literal)
export const maxDuration = 240;

export default async function DocumentVaultPage() {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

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
              {STORAGE_COPY.ar.pageTitle}
            </h1>
            <Badge variant="gold" className="text-[11px] px-2.5 py-0.5 font-bold shadow-2xs">
              ERPNext Private Vault
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-3xl">
            {STORAGE_COPY.ar.pageSubtitle}
          </p>
        </div>
      </div>

      {/* 2. Binary Drag & Drop Upload Card */}
      <UploadDocumentForm
        categories={mergeCanonicalDocumentCategories(defaults.documentCategories)}
      />

      {/* 3. Documents Vault Table Card */}
      <Card className="bg-white border-slate-200/90 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 p-6 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-600" />
              <span>{STORAGE_COPY.ar.vaultTableTitle}</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 mt-1 leading-relaxed">
              {STORAGE_COPY.ar.vaultTableSubtitle}
            </CardDescription>
          </div>
          <Badge variant="gold" className="text-xs px-3 py-1 font-mono">
            {documents.length} مستندات
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          <DocumentsVaultTable documents={documents} />
        </CardContent>
      </Card>
    </div>
  );
}
