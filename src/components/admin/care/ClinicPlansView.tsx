'use client';

import React, { useState } from 'react';
import { ClipboardList, FileText, Plus, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { CARE_CONFIG } from '@/config/care';
import { CareTaskCard } from '@/components/admin/online-care/CareTaskCard';
import { ClinicPlansTable } from './ClinicPlansTable';
import { UploadPlanDialog } from './UploadPlanDialog';
import type { CareTaskItem } from '@/modules/online-care/contracts/online-care.contract';
import type { ClinicNutritionPlan } from '@/modules/care/domain/clinic-plans.types';

interface Props {
  initialPlans?: (ClinicNutritionPlan | CareTaskItem)[];
  initialDueTasks?: CareTaskItem[];
}

type PriorityFilter = 'all' | 'urgent' | 'high' | 'medium' | 'low';
type WorkspaceTab = 'ledger' | 'due';

export function ClinicPlansView({
  initialPlans = [],
  initialDueTasks = [],
}: Props) {
  const { locale } = useSafeLocale();
  const careCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const copy = careCopy.clinic.plans;

  const rawPlans = initialPlans.filter((p): p is ClinicNutritionPlan => 'fileName' in p);
  const extraTasks = initialPlans.filter((p): p is CareTaskItem => 'taskId' in p);
  const mergedTasks = [...initialDueTasks, ...extraTasks];

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    rawPlans.length > 0 ? 'ledger' : 'due'
  );
  const [plans, setPlans] = useState<ClinicNutritionPlan[]>(rawPlans);
  const [dueTasks, setDueTasks] = useState<CareTaskItem[]>(mergedTasks);
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');

  // Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadPatient, setUploadPatient] = useState<{
    patientId: string;
    patientName: string;
    patientPhone?: string;
  } | null>(null);
  const [uploadTaskId, setUploadTaskId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleOpenGeneralUpload = () => {
    setUploadPatient(null);
    setUploadTaskId(null);
    setIsUploadOpen(true);
  };

  const handleUploadFromTask = (taskId: string) => {
    const task = dueTasks.find((t) => t.taskId === taskId);
    if (task) {
      setUploadPatient({
        patientId: task.patientId,
        patientName: task.patientName,
        patientPhone: task.patientPhone,
      });
      setUploadTaskId(taskId);
    } else {
      setUploadPatient(null);
      setUploadTaskId(taskId);
    }
    setIsUploadOpen(true);
  };

  const handleCompleteTask = (taskId: string) => {
    setDueTasks((prev) => prev.filter((t) => t.taskId !== taskId));
  };

  const handlePlanUploaded = (newPlan: ClinicNutritionPlan, resolvedTaskId?: string) => {
    setPlans((prev) => [newPlan, ...prev]);

    if (resolvedTaskId) {
      setDueTasks((prev) => prev.filter((t) => t.taskId !== resolvedTaskId));
    }

    setActiveTab('ledger');
    setToastMessage(copy.uploadModal.success);
  };

  const handlePlanDeleted = (planId: string) => {
    setPlans((prev) => prev.filter((p) => p.id !== planId));
  };

  const filteredDueTasks = dueTasks.filter(
    (p) => priorityFilter === 'all' || p.priority === priorityFilter
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-semibold"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header & Primary Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>{copy.title}</span>
            <Badge variant="outline" className="text-xs font-mono bg-emerald-50 text-emerald-700 border-emerald-200">
              {plans.length} {copy.tabs.ledger}
            </Badge>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {copy.subtitle}
          </p>
        </div>

        <Button
          type="button"
          onClick={handleOpenGeneralUpload}
          className="h-9 px-4 text-xs font-bold bg-[#1C3B2B] hover:bg-[#142a1f] text-white gap-2 shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{copy.uploadNewPlanBtn}</span>
        </Button>
      </div>

      {/* Segmented Workspace Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 pb-1">
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
            activeTab === 'ledger'
              ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-2xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{copy.tabs.ledger}</span>
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 rounded-full font-mono ${
              activeTab === 'ledger'
                ? 'bg-emerald-900/40 text-white border-white/20'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {plans.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('due')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
            activeTab === 'due'
              ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-2xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>{copy.tabs.due}</span>
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 rounded-full font-mono ${
              activeTab === 'due'
                ? 'bg-emerald-900/40 text-white border-white/20'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {dueTasks.length}
          </Badge>
        </button>
      </div>

      {/* Tab 1: Plans Ledger */}
      {activeTab === 'ledger' && (
        <ClinicPlansTable
          plans={plans}
          onPlanDeleted={handlePlanDeleted}
        />
      )}

      {/* Tab 2: Due Deliveries Taskboard */}
      {activeTab === 'due' && (
        <div className="space-y-4">
          {/* Operational Priority Filter */}
          <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3 flex-wrap">
            <span className="text-xs font-bold text-slate-700 ml-2">
              {copy.priorityFilterLabel}
            </span>
            <button
              type="button"
              onClick={() => setPriorityFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                priorityFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {copy.priorities.all}
            </button>
            <button
              type="button"
              onClick={() => setPriorityFilter('urgent')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                priorityFilter === 'urgent'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {copy.priorities.urgent}
            </button>
            <button
              type="button"
              onClick={() => setPriorityFilter('high')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                priorityFilter === 'high'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {copy.priorities.high}
            </button>
            <button
              type="button"
              onClick={() => setPriorityFilter('medium')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                priorityFilter === 'medium'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {copy.priorities.medium}
            </button>
            <button
              type="button"
              onClick={() => setPriorityFilter('low')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                priorityFilter === 'low'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {copy.priorities.low}
            </button>
          </div>

          {filteredDueTasks.length === 0 ? (
            <div className="p-8 text-center rounded-2xl border border-slate-200 bg-white space-y-1">
              <p className="text-xs text-slate-500 font-medium">{copy.empty}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDueTasks.map((task) => (
                <CareTaskCard
                  key={task.taskId}
                  task={task}
                  modality={CARE_CONFIG.modalities.clinic}
                  showTier={false}
                  onComplete={handleCompleteTask}
                  onUploadPlan={handleUploadFromTask}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Upload & Assign Plan Dialog */}
      <UploadPlanDialog
        open={isUploadOpen}
        onOpenChange={setIsUploadOpen}
        defaultPatient={uploadPatient}
        taskId={uploadTaskId}
        onSuccess={handlePlanUploaded}
      />
    </div>
  );
}
