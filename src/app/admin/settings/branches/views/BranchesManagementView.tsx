'use client';

import React, { useState } from 'react';
import {
  Building2,
  Plus,
  MapPin,
  Clock,
  Phone,
  Edit2,
  Trash2,
  CheckCircle2,
  Stethoscope,
  Activity,
  Star,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { SETTINGS_COPY } from '@/copy/settings';
import type { ClinicBranch } from '@/modules/admin/clinic-settings.types';
import { deleteClinicBranchAction } from '@/actions/branches';
import { BranchFormDialog } from './BranchFormDialog';

interface Props {
  initialBranches: ClinicBranch[];
}

export function BranchesManagementView({ initialBranches }: Props) {
  const copy = SETTINGS_COPY.branches;

  const [branches, setBranches] = useState<ClinicBranch[]>(initialBranches);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [branchToEdit, setBranchToEdit] = useState<ClinicBranch | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalRooms = branches.reduce(
    (sum, b) => sum + (b.examinationRooms?.length || 0),
    0
  );
  const totalInbodyRooms = branches.reduce(
    (sum, b) =>
      sum +
      (b.examinationRooms?.filter((r) => r.roomType === 'inbody').length || 0),
    0
  );

  const handleOpenCreate = () => {
    setBranchToEdit(null);
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (branch: ClinicBranch) => {
    setBranchToEdit(branch);
    setIsDialogOpen(true);
  };

  const handleSavedBranch = (saved: ClinicBranch) => {
    setBranches((prev) => {
      // If the saved branch is primary, unset isPrimary on all others
      const normalized = saved.isPrimary
        ? prev.map((b) => ({ ...b, isPrimary: b.id === saved.id }))
        : [...prev];

      const exists = normalized.some((b) => b.id === saved.id);
      if (exists) {
        return normalized.map((b) => (b.id === saved.id ? saved : b));
      }
      return [...normalized, saved];
    });

    setToastMessage(
      branchToEdit ? copy.alerts.updatedSuccess : copy.alerts.createdSuccess
    );
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleDeleteBranch = async (branch: ClinicBranch) => {
    if (branch.isPrimary) {
      setErrorMessage(copy.alerts.cannotDeletePrimary);
      setTimeout(() => setErrorMessage(null), 3000);
      return;
    }

    if (!confirm(copy.alerts.confirmDelete)) return;

    const res = await deleteClinicBranchAction({ branchId: branch.id });
    if (res.success) {
      setBranches((prev) => prev.filter((b) => b.id !== branch.id));
      setToastMessage(copy.alerts.deletedSuccess);
      setTimeout(() => setToastMessage(null), 3000);
    } else {
      setErrorMessage(res.error || 'فشل حذف الفرع');
      setTimeout(() => setErrorMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Messages */}
      {toastMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2.5 animate-in slide-in-from-top-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-bold flex items-center gap-2.5 animate-in slide-in-from-top-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">إجمالي الفروع والمقرات</div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{branches.length}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">غرف الكشف والاستشارات</div>
            <div className="text-2xl font-bold font-mono text-indigo-700 mt-1">{totalRooms}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
            <Stethoscope className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">وحدات فحص InBody</div>
            <div className="text-2xl font-bold font-mono text-teal-700 mt-1">{totalInbodyRooms}</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
            <Activity className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200/80 text-purple-700 flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{copy.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{copy.desc}</p>
          </div>
        </div>

        <Button
          onClick={handleOpenCreate}
          className="gap-2 text-xs font-bold px-5 h-11 bg-purple-600 hover:bg-purple-700 text-white shadow-xs rounded-2xl shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{copy.addBranchButton}</span>
        </Button>
      </div>

      {/* Branches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {branches.map((branch) => {
          const roomsCount = branch.examinationRooms?.length || 0;
          return (
            <Card
              key={branch.id}
              className={`rounded-3xl border transition-all duration-200 hover:shadow-md ${
                branch.isPrimary
                  ? 'border-purple-300 bg-linear-to-b from-purple-50/20 to-white'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <CardHeader className="pb-3 border-b border-slate-100">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base font-bold text-slate-900">
                        {branch.nameAr}
                      </CardTitle>
                      <Badge variant="outline" className="font-mono text-[10px] uppercase font-bold text-slate-600 bg-slate-50 border-slate-200">
                        {branch.code}
                      </Badge>
                      {branch.isPrimary && (
                        <Badge variant="gold" className="text-[10px] font-bold gap-1 px-2 py-0.5">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                          <span>{copy.primaryBadge}</span>
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="text-xs text-slate-500 mt-1 font-medium" dir="ltr">
                      {branch.nameEn}
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenEdit(branch)}
                      className="w-8 h-8 rounded-xl text-slate-500 hover:text-purple-600 hover:bg-purple-50"
                      title="تعديل الفرع"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    {!branch.isPrimary && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteBranch(branch)}
                        className="w-8 h-8 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        title="حذف الفرع"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-4 space-y-3.5">
                {/* Physical Location */}
                <div className="flex items-start gap-2 text-xs text-slate-700">
                  <MapPin className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-medium">
                      {branch.addressStreet || 'العنوان غير محدد'}, {branch.city}
                    </span>
                    {branch.googleMapsUrl && (
                      <a
                        href={branch.googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-purple-600 hover:underline mr-2"
                      >
                        <span>(عرض على الخريطة)</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Operating Schedule */}
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>
                    مواعيد العمل:{' '}
                    <strong className="font-bold font-mono text-slate-900">
                      {branch.workingHoursStart} – {branch.workingHoursEnd}
                    </strong>
                  </span>
                </div>

                {/* Direct Phone */}
                {branch.phone && (
                  <div className="flex items-center gap-2 text-xs text-slate-700">
                    <Phone className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span dir="ltr" className="font-mono text-xs">
                      {branch.phone}
                    </span>
                  </div>
                )}
                {branch.whatsapp && (
                  <div className="flex items-center gap-2 text-xs text-slate-700">
                    <span className="text-emerald-600 text-xs font-bold shrink-0">WA</span>
                    <span dir="ltr" className="font-mono text-xs">
                      {branch.whatsapp}
                    </span>
                  </div>
                )}

                {/* Cost Center */}
                {branch.costCenter && (
                  <div className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-xl border border-slate-200/60 font-mono">
                    <span className="font-sans text-slate-700 font-semibold ml-1">
                      {copy.costCenterLabel}:
                    </span>
                    <span>{branch.costCenter}</span>
                  </div>
                )}

                {/* Examination Rooms List / Chips */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5 text-purple-600" />
                      <span>{copy.roomsCount} ({roomsCount})</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {branch.examinationRooms && branch.examinationRooms.length > 0 ? (
                      branch.examinationRooms.map((room) => (
                        <span
                          key={room.id}
                          className={`text-[11px] px-2.5 py-1 rounded-lg border font-medium ${
                            room.roomType === 'inbody'
                              ? 'bg-teal-50 border-teal-200 text-teal-800'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {room.nameAr}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">لا توجد غرف كشف مسجلة</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Dialog for Add / Edit */}
      <BranchFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        branchToEdit={branchToEdit}
        onSaved={handleSavedBranch}
      />
    </div>
  );
}
