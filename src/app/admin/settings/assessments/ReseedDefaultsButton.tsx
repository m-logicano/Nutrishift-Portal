'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { seedAssessmentDefaultsAction } from '@/actions/assessment-settings';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

export function ReseedDefaultsButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleReseed = () => {
    if (!window.confirm(assessmentsCopyAr.settings.reseedConfirm)) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const res = await seedAssessmentDefaultsAction();
      if (res.success) {
        setFeedback({
          type: 'success',
          message: `${assessmentsCopyAr.settings.reseedSuccess} (${res.formsSeeded ?? 0} نماذج، ${res.rulesSeeded ?? 0} قواعد)`,
        });
        router.refresh();
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشلت عملية مزامنة البيانات الافتراضية',
        });
      }
    });
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleReseed}
        disabled={isPending}
        className="text-xs gap-1.5 h-8 border-slate-300 text-slate-700 hover:bg-slate-100"
      >
        <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isPending ? 'animate-spin' : ''}`} />
        <span>{isPending ? 'جاري المزامنة...' : assessmentsCopyAr.settings.reseedDefaults}</span>
      </Button>

      {feedback && (
        <div
          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}
    </div>
  );
}
