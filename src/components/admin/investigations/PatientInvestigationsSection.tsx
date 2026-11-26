'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, FileDown, FileUp, FlaskConical, Loader2, Plus } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type { AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { ingestInvestigationDocumentsAction } from '@/actions/investigations';
import type { PatientInvestigationsDossierBundle } from '@/modules/investigations/application/biomarker-trends.service';
import type { InvestigationDomain } from '@/modules/investigations/domain/investigation.enums';
import { BiomarkerTrendsMatrixAndChart } from '@/components/admin/investigations/BiomarkerTrendsMatrixAndChart';
import { ClinicalInvestigationPrintDialog } from '@/components/admin/investigations/ClinicalInvestigationPrintDialog';
import { ImagingAndOtherReportsList } from '@/components/admin/investigations/ImagingAndOtherReportsList';
import { OrderInvestigationsDialog } from '@/components/admin/investigations/OrderInvestigationsDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface PatientInvestigationsSectionProps {
  readonly locale: AdminUiLocale;
  readonly patientId: string;
  readonly practitionerId: string;
  readonly data: PatientInvestigationsDossierBundle;
  readonly onRefresh: () => void;
}

type DomainSwitch = 'labs' | 'imaging' | 'other' | 'orders';

export function PatientInvestigationsSection({
  locale,
  patientId,
  practitionerId,
  data,
  onRefresh,
}: PatientInvestigationsSectionProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const router = useRouter();
  const [domainSwitch, setDomainSwitch] = useState<DomainSwitch>('labs');
  const [orderOpen, setOrderOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [uploadDomain, setUploadDomain] = useState<InvestigationDomain>('laboratory');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const imagingResults = data.results.filter((r) => r.domain === 'imaging');
  const otherResults = data.results.filter((r) => r.domain === 'other');

  const handleQuickAdHocUpload = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (uploadFiles.length === 0 || uploading) return;
    setUploading(true);
    setUploadError(null);
    const fd = new FormData();
    fd.set('patientId', patientId);
    fd.set('domain', uploadDomain);
    for (const file of uploadFiles) fd.append('files', file);

    const res = await ingestInvestigationDocumentsAction(fd);
    setUploading(false);
    if (!res.success || !res.data) {
      setUploadError(res.error ?? copy.errors.invalidInput);
      return;
    }
    setUploadFiles([]);
    onRefresh();
    router.push(INVESTIGATIONS_CONFIG.routes.resultReview(res.data.id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-[#1C3B2B]" />
          <h2 className="text-lg font-bold text-[#1C3B2B]">{copy.nav.patientSectionTitle}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setPrintOpen(true)}
          >
            <FileDown className="w-4 h-4 me-1.5 text-[#C59B48]" />
            {copy.dossier.exportApprovedPdfBtn}
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
            onClick={() => setOrderOpen(true)}
          >
            <Plus className="w-4 h-4 me-1.5 text-[#C59B48]" />
            {copy.dossier.orderBtn}
          </Button>
        </div>
      </div>

      {data.criticalAlerts.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{copy.dossier.criticalBannerTitle}</span>
          </div>
          <Link
            href={INVESTIGATIONS_CONFIG.routes.resultReview(data.criticalAlerts[0]!.resultId)}
            className="underline font-bold"
          >
            {copy.queue.openReview}
          </Link>
        </div>
      )}

      <Card className="border-slate-200 bg-white">
        <CardContent className="pt-4">
          <form onSubmit={handleQuickAdHocUpload} className="flex flex-wrap items-center gap-2.5">
            <FileUp className="w-4 h-4 text-[#C59B48]" />
            <span className="text-xs font-semibold text-[#1C3B2B]">{copy.dossier.adHocUploadBtn}</span>
            <select
              value={uploadDomain}
              onChange={(e) => setUploadDomain(e.target.value as InvestigationDomain)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="laboratory">{copy.domains.laboratory}</option>
              <option value="imaging">{copy.domains.imaging}</option>
              <option value="other">{copy.domains.other}</option>
            </select>
            <Input
              type="file"
              multiple
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setUploadFiles(Array.from(e.target.files ?? []))}
              className="max-w-xs h-8 text-xs"
            />
            <Button
              type="submit"
              size="sm"
              disabled={uploading || uploadFiles.length === 0}
              className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : copy.uploadPortal.submitUploadBtn}
            </Button>
          </form>
          {uploadError && <p className="text-xs text-red-600 mt-2">{uploadError}</p>}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        {(['labs', 'imaging', 'other', 'orders'] as const).map((tab) => (
          <Button
            key={tab}
            type="button"
            size="sm"
            variant={domainSwitch === tab ? 'default' : 'outline'}
            className={domainSwitch === tab ? 'bg-[#1C3B2B] text-white' : 'bg-white text-slate-700'}
            onClick={() => setDomainSwitch(tab)}
          >
            {copy.dossier.domainSwitch[tab]}
          </Button>
        ))}
      </div>

      {domainSwitch === 'labs' && (
        <BiomarkerTrendsMatrixAndChart locale={locale} series={data.trends.series} />
      )}

      {domainSwitch === 'imaging' && (
        <ImagingAndOtherReportsList
          locale={locale}
          results={imagingResults}
          emptyMessage={copy.dossier.noImagingData}
        />
      )}

      {domainSwitch === 'other' && (
        <ImagingAndOtherReportsList
          locale={locale}
          results={otherResults}
          emptyMessage={copy.dossier.noOtherData}
        />
      )}

      {domainSwitch === 'orders' && (
        <div className="space-y-2">
          {data.orders.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              {copy.dossier.noOrdersData}
            </div>
          ) : (
            data.orders.map((order) => (
              <div
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-[#1C3B2B]">{order.orderNumber}</div>
                  <div className="text-slate-500">
                    {order.items.length} tests • {order.createdAt.slice(0, 10)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{copy.orderStatuses[order.status]}</Badge>
                  <Button asChild size="sm" variant="outline">
                    <Link href={INVESTIGATIONS_CONFIG.routes.orderDetail(order.id)}>
                      {copy.queue.viewOrder}
                    </Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <OrderInvestigationsDialog
        open={orderOpen}
        onOpenChange={setOrderOpen}
        locale={locale}
        patientId={patientId}
        practitionerId={practitionerId}
        catalogItems={data.catalogItems}
        panels={data.panels}
        onCreated={onRefresh}
      />

      <ClinicalInvestigationPrintDialog
        open={printOpen}
        onOpenChange={setPrintOpen}
        locale={locale}
        patientId={patientId}
      />
    </div>
  );
}
