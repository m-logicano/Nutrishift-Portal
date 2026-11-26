'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ExternalLink, FileUp, Loader2 } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { ingestInvestigationDocumentsAction } from '@/actions/investigations';
import {
  InvestigationDomainSchema,
  type InvestigationDomain,
} from '@/modules/investigations/domain/investigation.enums';
import type { InvestigationOrder } from '@/modules/investigations/domain/order.types';
import type { InvestigationResultRecord } from '@/modules/investigations/domain/result.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface InvestigationsQueueViewProps {
  readonly locale: AdminUiLocale;
  readonly orders: readonly InvestigationOrder[];
  readonly results: readonly InvestigationResultRecord[];
  readonly patientNamesById: Readonly<Record<string, string>>;
  readonly canIngest: boolean;
}

export function InvestigationsQueueView({
  locale,
  orders,
  results,
  patientNamesById,
  canIngest,
}: InvestigationsQueueViewProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const router = useRouter();

  const [domainFilter, setDomainFilter] = useState<'all' | InvestigationDomain>('all');
  const [uploadPatientId, setUploadPatientId] = useState('');
  const [uploadDomain, setUploadDomain] = useState<InvestigationDomain>('laboratory');
  const [uploadCenter, setUploadCenter] = useState('');
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const criticalResultsCount = results.filter((r) => r.criticalCount > 0).length;

  const filteredResults = results.filter((r) =>
    domainFilter === 'all' ? true : r.domain === domainFilter
  );

  const handleAdHocIngest = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (!uploadPatientId.trim() || uploadFiles.length === 0 || uploading) return;
    setUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.set('patientId', uploadPatientId.trim());
    formData.set('domain', uploadDomain);
    if (uploadCenter.trim()) formData.set('performingCenter', uploadCenter.trim());
    for (const file of uploadFiles) {
      formData.append('files', file);
    }

    const res = await ingestInvestigationDocumentsAction(formData);
    setUploading(false);
    if (!res.success || !res.data) {
      setUploadError(res.error ?? copy.errors.invalidInput);
      return;
    }
    setUploadFiles([]);
    setUploadCenter('');
    router.push(INVESTIGATIONS_CONFIG.routes.resultReview(res.data.id));
  };

  return (
    <div
      dir={LOCALE_CONFIG.dirByUiLocale[locale]}
      className="container mx-auto max-w-6xl py-6 px-4 space-y-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[#1C3B2B]">{copy.nav.queueTitle}</h1>
          <p className="text-xs text-slate-500">{copy.queue.subtitle}</p>
        </div>
        <select
          value={domainFilter}
          onChange={(e) => setDomainFilter(e.target.value as 'all' | InvestigationDomain)}
          className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs"
        >
          <option value="all">{copy.queue.allFilter}</option>
          {InvestigationDomainSchema.options.map((d) => (
            <option key={d} value={d}>
              {copy.domains[d]}
            </option>
          ))}
        </select>
      </header>

      {criticalResultsCount > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
          <span>
            {copy.queue.criticalAlertsBanner} ({criticalResultsCount})
          </span>
        </div>
      )}

      {canIngest && (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-[#1C3B2B] flex items-center gap-2">
              <FileUp className="w-4 h-4 text-[#C59B48]" />
              {copy.dossier.adHocUploadBtn}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAdHocIngest} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <Input
                value={uploadPatientId}
                onChange={(e) => setUploadPatientId(e.target.value)}
                placeholder={isAr ? 'معرّف المريض (PAT-...)' : 'Patient ID (PAT-...)'}
              />
              <select
                value={uploadDomain}
                onChange={(e) => setUploadDomain(e.target.value as InvestigationDomain)}
                className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                {InvestigationDomainSchema.options.map((d) => (
                  <option key={d} value={d}>
                    {copy.domains[d]}
                  </option>
                ))}
              </select>
              <Input
                value={uploadCenter}
                onChange={(e) => setUploadCenter(e.target.value)}
                placeholder={copy.review.performingCenterLabel}
              />
              <Input
                type="file"
                multiple
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setUploadFiles(Array.from(e.target.files ?? []))}
              />
              <Button
                type="submit"
                disabled={uploading || !uploadPatientId.trim() || uploadFiles.length === 0}
                className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  copy.uploadPortal.submitUploadBtn
                )}
              </Button>
            </form>
            {uploadError && <p className="text-xs text-red-600 mt-2">{uploadError}</p>}
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200 bg-white">
        <CardHeader className="py-3">
          <CardTitle className="text-sm font-bold text-[#1C3B2B]">
            {copy.queue.resultsReviewTab} ({filteredResults.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {filteredResults.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">{copy.queue.noResults}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.print.patientLabel}</TableHead>
                  <TableHead>{copy.queue.filterByDomain}</TableHead>
                  <TableHead>{copy.queue.filterByStatus}</TableHead>
                  <TableHead>{isAr ? 'التنبيهات' : 'Flags'}</TableHead>
                  <TableHead>{isAr ? 'تحديث' : 'Updated'}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredResults.map((res) => (
                  <TableRow key={res.id}>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-slate-900">
                        {patientNamesById[res.patientId] ?? res.patientId}
                      </div>
                      <div className="text-slate-400">
                        {copy.entryOrigins[res.entryOrigin]} • {res.performingCenter ?? '—'}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline">{copy.domains[res.domain]}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge
                        variant={
                          res.status === 'extraction_failed'
                            ? 'destructive'
                            : res.status === 'final' || res.status === 'amended'
                              ? 'default'
                              : 'secondary'
                        }
                      >
                        {copy.resultStatuses[res.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs space-x-1">
                      {res.criticalCount > 0 && (
                        <Badge variant="destructive">
                          {res.criticalCount} {copy.flags.critical}
                        </Badge>
                      )}
                      {res.unitMismatchCount > 0 && (
                        <Badge variant="outline" className="border-amber-400 text-amber-800">
                          {res.unitMismatchCount} {copy.flags.unit_mismatch}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">{res.updatedAt.slice(0, 16)}</TableCell>
                    <TableCell className="text-end">
                      <Button asChild size="sm" variant="outline">
                        <Link href={INVESTIGATIONS_CONFIG.routes.resultReview(res.id)}>
                          {copy.queue.openReview}
                          <ExternalLink className="w-3.5 h-3.5 ms-1" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-white">
        <CardHeader className="py-3">
          <CardTitle className="text-sm font-bold text-[#1C3B2B]">
            {copy.queue.pendingOrdersTab} ({orders.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {orders.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 text-center">{copy.queue.noOrders}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{copy.order.orderNumberLabel}</TableHead>
                  <TableHead>{copy.print.patientLabel}</TableHead>
                  <TableHead>{copy.order.urgencyLabel}</TableHead>
                  <TableHead>{copy.queue.filterByStatus}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="text-xs font-semibold text-[#1C3B2B]">
                      {order.orderNumber}
                    </TableCell>
                    <TableCell className="text-xs">
                      {patientNamesById[order.patientId] ?? order.patientId}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline">{copy.urgencies[order.urgency]}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="secondary">{copy.orderStatuses[order.status]}</Badge>
                    </TableCell>
                    <TableCell className="text-end">
                      <Button asChild size="sm" variant="ghost">
                        <Link href={INVESTIGATIONS_CONFIG.routes.orderDetail(order.id)}>
                          {copy.queue.viewOrder}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
