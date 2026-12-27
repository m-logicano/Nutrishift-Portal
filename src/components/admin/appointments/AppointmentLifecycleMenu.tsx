'use client';

import React from 'react';
import { MoreVertical, CalendarClock, XCircle, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AdminUiLocale } from '@/config/locale';
import {
  evaluateAppointmentLifecycleActions,
  type AppointmentLifecycleSubject,
} from '@/modules/appointments/domain/appointment-lifecycle-policy';

export interface AppointmentLifecyclePermissions {
  readonly canReschedule: boolean;
  readonly canCancel: boolean;
  readonly canDelete: boolean;
}

export const DEFAULT_LIFECYCLE_PERMISSIONS: AppointmentLifecyclePermissions = {
  canReschedule: true,
  canCancel: true,
  canDelete: true,
};

export interface AppointmentLifecycleMenuProps {
  readonly subject: AppointmentLifecycleSubject;
  readonly permissions?: AppointmentLifecyclePermissions;
  readonly onReschedule: () => void;
  readonly onCancel: () => void;
  readonly onDelete: () => void;
  readonly locale?: AdminUiLocale;
  readonly className?: string;
}

/**
 * Dedicated lifecycle actions menu (⋮) for Reschedule, Cancel, and Hard Delete.
 * Driven strictly by the single-source-of-truth domain policy and RBAC flags.
 */
export function AppointmentLifecycleMenu({
  subject,
  permissions = DEFAULT_LIFECYCLE_PERMISSIONS,
  onReschedule,
  onCancel,
  onDelete,
  locale = 'ar',
  className,
}: AppointmentLifecycleMenuProps): React.ReactElement | null {
  const hasAnyPermission =
    permissions.canReschedule || permissions.canCancel || permissions.canDelete;
  if (!hasAnyPermission) {
    return null;
  }

  const isAr = locale === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).lifecycleActions;
  const evaluation = evaluateAppointmentLifecycleActions(subject);

  return (
    <DropdownMenu dir={dir}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          dir={dir}
          aria-label={copy.menuTriggerAria}
          title={copy.menuTriggerAria}
          className={cn(
            'inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-[#1C3B2B] hover:border-slate-300 transition-colors cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 shrink-0',
            className
          )}
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={4}
        className={cn(
          'w-72 p-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 space-y-0.5',
          isAr ? 'text-right' : 'text-left'
        )}
      >
        <DropdownMenuLabel className="px-2 py-1.5 text-[11px] font-bold text-[#1C3B2B] tracking-wide">
          {copy.menuTitle}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="my-1 bg-slate-100" />

        {permissions.canReschedule && (
          <DropdownMenuItem
            disabled={!evaluation.reschedule.allowed}
            onClick={evaluation.reschedule.allowed ? onReschedule : undefined}
            className={cn(
              'flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors',
              evaluation.reschedule.allowed
                ? 'text-slate-800 hover:bg-[#1C3B2B]/5 hover:text-[#1C3B2B] focus:bg-[#1C3B2B]/5 cursor-pointer'
                : 'text-slate-400 opacity-75 cursor-not-allowed'
            )}
          >
            <CalendarClock
              className={cn(
                'w-4 h-4 shrink-0 mt-0.5',
                evaluation.reschedule.allowed ? 'text-[#C59B48]' : 'text-slate-300'
              )}
            />
            <div className="min-w-0 flex-1">
              <span className="font-semibold block">{copy.rescheduleItem}</span>
              {!evaluation.reschedule.allowed && (
                <span className="text-[10px] text-slate-400 block leading-snug mt-0.5">
                  {copy.reasons[evaluation.reschedule.reasonCode]}
                </span>
              )}
            </div>
          </DropdownMenuItem>
        )}

        {permissions.canCancel && (
          <DropdownMenuItem
            disabled={!evaluation.cancel.allowed}
            onClick={evaluation.cancel.allowed ? onCancel : undefined}
            className={cn(
              'flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors',
              evaluation.cancel.allowed
                ? 'text-amber-900 hover:bg-amber-50 focus:bg-amber-50 cursor-pointer'
                : 'text-slate-400 opacity-75 cursor-not-allowed'
            )}
          >
            <XCircle
              className={cn(
                'w-4 h-4 shrink-0 mt-0.5',
                evaluation.cancel.allowed ? 'text-amber-600' : 'text-slate-300'
              )}
            />
            <div className="min-w-0 flex-1">
              <span className="font-semibold block">{copy.cancelItem}</span>
              {!evaluation.cancel.allowed && (
                <span className="text-[10px] text-slate-400 block leading-snug mt-0.5">
                  {copy.reasons[evaluation.cancel.reasonCode]}
                </span>
              )}
            </div>
          </DropdownMenuItem>
        )}

        {permissions.canDelete && (
          <>
            <DropdownMenuSeparator className="my-1 bg-slate-100" />
            <DropdownMenuItem
              disabled={!evaluation.delete.allowed}
              onClick={evaluation.delete.allowed ? onDelete : undefined}
              className={cn(
                'flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors',
                evaluation.delete.allowed
                  ? 'text-rose-700 hover:bg-rose-50 focus:bg-rose-50 cursor-pointer'
                  : 'text-slate-400 opacity-75 cursor-not-allowed'
              )}
            >
              <Trash2
                className={cn(
                  'w-4 h-4 shrink-0 mt-0.5',
                  evaluation.delete.allowed ? 'text-rose-600' : 'text-slate-300'
                )}
              />
              <div className="min-w-0 flex-1">
                <span className="font-semibold block">{copy.deleteItem}</span>
                {!evaluation.delete.allowed && (
                  <span className="text-[10px] text-slate-400 block leading-snug mt-0.5">
                    {copy.reasons[evaluation.delete.reasonCode]}
                  </span>
                )}
              </div>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
