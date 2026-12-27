'use client';

import React, { useState, useTransition } from 'react';
import {
  FileText,
  Eye,
  Download,
  Trash2,
  Search,
  MessageCircle,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { DocumentPreviewDialog, type PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import { deleteClinicPlanAction } from '@/actions/clinic-plans';
import type { ClinicNutritionPlan } from '@/modules/care/domain/clinic-plans.types';

export interface ClinicPlansTableProps {
  plans: ClinicNutritionPlan[];
  onPlanDeleted?: (planId: string) => void;
}

export function ClinicPlansTable({ plans, onPlanDeleted }: ClinicPlansTableProps) {
  const { locale } = useSafeLocale();
  const careCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const copy = careCopy.clinic.plans.ledger;
  const deleteCopy = careCopy.clinic.plans.deleteDialog;

  const [searchQuery, setSearchQuery] = useState('');
  const [previewDoc, setPreviewDoc] = useState<PreviewableDocument | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<ClinicNutritionPlan | null>(null);
  const [isDeleting, startDeleteTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const filteredPlans = plans.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      p.fileName.toLowerCase().includes(q) ||
      p.patientName.toLowerCase().includes(q) ||
      p.patientId.toLowerCase().includes(q) ||
      (p.patientPhone && p.patientPhone.includes(q))
    );
  });

  const handleDeleteConfirm = () => {
    if (!deletingTarget) return;

    startDeleteTransition(async () => {
      const res = await deleteClinicPlanAction({
        planId: deletingTarget.id,
        patientId: deletingTarget.patientId,
      });

      if (res.success) {
        setFeedback({ type: 'success', message: deleteCopy.success });
        onPlanDeleted?.(deletingTarget.id);
        setDeletingTarget(null);
      } else {
        setFeedback({ type: 'error', message: res.error || deleteCopy.error });
        setDeletingTarget(null);
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Toast Feedback */}
      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-bold px-2 hover:opacity-75"
          >
            ✕
          </button>
        </div>
      )}

      {/* Search Input Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="relative w-full max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 rtl:right-3 ltr:left-3" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="text-xs h-9 bg-white border-slate-200/90 pl-3 pr-9 rtl:pr-9 rtl:pl-3 ltr:pl-9 ltr:pr-3 focus:bg-white"
          />
        </div>

        <Badge variant="outline" className="text-xs px-2.5 py-1 bg-slate-50 text-slate-700 border-slate-200">
          {filteredPlans.length} {careCopy.clinic.plans.pendingCountSuffix}
        </Badge>
      </div>

      {/* Plans Table */}
      {filteredPlans.length === 0 ? (
        <div className="text-center py-16 px-4 space-y-3 rounded-2xl bg-white border border-slate-200/80 shadow-2xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="font-bold text-slate-800 text-sm">{copy.empty}</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {copy.subtitle}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/70 border-b border-slate-100">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-right py-3.5 pr-6 font-semibold text-xs text-slate-600">
                    {copy.colPatient}
                  </TableHead>
                  <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                    {copy.colFile}
                  </TableHead>
                  <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                    {copy.colDate}
                  </TableHead>
                  <TableHead className="text-right py-3.5 font-semibold text-xs text-slate-600">
                    {copy.colNotes}
                  </TableHead>
                  <TableHead className="text-left py-3.5 pl-6 font-semibold text-xs text-slate-600">
                    {copy.colActions}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-slate-100">
                {filteredPlans.map((plan) => {
                  const waUrl = plan.patientPhone ? buildWhatsAppUrl(plan.patientPhone) : null;

                  return (
                    <TableRow key={plan.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Patient Details */}
                      <TableCell className="py-4 pr-6">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <PatientProfileLink
                              patientId={plan.patientId}
                              patientName={plan.patientName}
                              patientPhone={plan.patientPhone}
                              className="font-bold text-sm text-slate-900"
                            />
                            <Badge variant="outline" className="text-[10px] font-mono border-slate-200 text-slate-600">
                              {plan.patientId}
                            </Badge>
                          </div>
                          {plan.patientPhone && (
                            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                              <span>{plan.patientPhone}</span>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="WhatsApp"
                                  className="text-emerald-600 hover:text-emerald-700 inline-flex items-center"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* File Info */}
                      <TableCell className="py-4">
                        <div className="flex items-center gap-2 max-w-xs">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-slate-800 text-xs truncate" title={plan.fileName}>
                            {plan.fileName}
                          </span>
                          <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0">
                            {copy.statusActive}
                          </Badge>
                        </div>
                      </TableCell>

                      {/* Date */}
                      <TableCell className="py-4 font-mono text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{formatDateDDMMYYYY(plan.creation)}</span>
                        </div>
                      </TableCell>

                      {/* Clinical Notes */}
                      <TableCell className="py-4 text-xs text-slate-600 max-w-sm truncate" title={plan.notes || ''}>
                        {plan.notes || <span className="text-slate-300">—</span>}
                      </TableCell>

                      {/* Action Buttons */}
                      <TableCell className="py-4 pl-6 text-left">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Preview PDF */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              setPreviewDoc({
                                id: plan.id,
                                fileName: plan.fileName,
                                fileCategory: plan.category,
                              })
                            }
                            className="h-8 w-8 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                            title={copy.preview}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>

                          {/* Direct Secure Download */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            asChild
                            className="h-8 w-8 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                            title={copy.download}
                          >
                            <a
                              href={`/api/storage/files/${encodeURIComponent(plan.id)}?action=view`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          </Button>

                          {/* Delete Plan */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeletingTarget(plan)}
                            className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                            title={copy.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* PDF In-Modal Preview Dialog */}
      {previewDoc && (
        <DocumentPreviewDialog
          document={previewDoc}
          isOpen={Boolean(previewDoc)}
          onClose={() => setPreviewDoc(null)}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deletingTarget)} onOpenChange={(open) => !open && setDeletingTarget(null)}>
        <DialogContent className="bg-white border-slate-200 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              {deleteCopy.title}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-600 leading-relaxed">
              {deleteCopy.description}
              {deletingTarget && (
                <span className="block mt-2 font-mono font-bold text-slate-900">
                  {deletingTarget.fileName} ({deletingTarget.patientName})
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingTarget(null)}
              disabled={isDeleting}
              className="text-xs"
            >
              {deleteCopy.cancelBtn}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{deleteCopy.deleting}</span>
                </>
              ) : (
                deleteCopy.confirmBtn
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
