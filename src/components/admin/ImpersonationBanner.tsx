'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ImpersonationSession } from '@/modules/auth/domain/impersonation.types';
import { exitImpersonationAction } from '@/actions/impersonation';
import { ROLE_LABELS } from '@/copy/settings';
import { Button } from '@/components/ui/button';
import { Eye, LogOut } from 'lucide-react';

interface ImpersonationBannerProps {
  session: ImpersonationSession;
}

export function ImpersonationBanner({ session }: ImpersonationBannerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const roleTitle = ROLE_LABELS[session.assumedRole]?.title || session.assumedRole;
  const targetName = session.assumedUserName || session.assumedUserId;

  const handleExit = () => {
    startTransition(async () => {
      await exitImpersonationAction();
      router.refresh();
      router.push('/admin/dashboard');
    });
  };

  return (
    <div
      role="alert"
      dir="rtl"
      className="sticky top-0 z-50 w-full bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 text-white shadow-md border-b-2 border-amber-800/20 px-4 py-2.5 transition-all"
    >
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5 font-medium">
          <div className="w-6 h-6 rounded-lg bg-black/20 flex items-center justify-center shrink-0">
            <Eye className="w-3.5 h-3.5 text-amber-200 animate-pulse" />
          </div>
          <div>
            <span className="font-bold">وضع المحاكاة والمعاينة نشط: </span>
            <span>
              أنت تتصفح حالياً بصلاحية <span className="font-bold underline decoration-amber-300">{roleTitle}</span>
              {targetName && <span> ({targetName})</span>}
            </span>
            <span className="text-amber-100 mr-2 text-[11px]">
              | المشغل الفعلي: {session.actorName} ({session.actorEmail})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            size="sm"
            variant="destructive"
            onClick={handleExit}
            disabled={isPending}
            className="bg-black/30 hover:bg-black/50 text-white border border-white/20 text-xs font-bold gap-1.5 h-8 px-3 shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isPending ? 'جاري العودة...' : 'إنهاء وضع المحاكاة'}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
