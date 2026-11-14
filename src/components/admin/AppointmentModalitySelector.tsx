'use client';

import React from 'react';
import { MapPin, Video } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ONLINE_CARE_COPY } from '@/copy/online-care';

export interface AppointmentModalitySelectorProps {
  modality: 'In-Clinic' | 'Telehealth';
  onChangeModality: (modality: 'In-Clinic' | 'Telehealth') => void;
  meetingLink: string;
  onChangeMeetingLink: (meetingLink: string) => void;
  locale?: string;
  className?: string;
  disabled?: boolean;
}

export function AppointmentModalitySelector({
  modality,
  onChangeModality,
  meetingLink,
  onChangeMeetingLink,
  locale = 'ar',
  className,
  disabled = false,
}: AppointmentModalitySelectorProps) {
  const isEn = locale === 'en';
  const copy = isEn ? ONLINE_CARE_COPY.en.modality : ONLINE_CARE_COPY.ar.modality;

  return (
    <div className={cn('space-y-2 pt-1 pb-1', className)}>
      <label className="text-[11px] font-bold text-slate-700 block">
        {copy.label}
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChangeModality('In-Clinic')}
          className={cn(
            'p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer',
            modality === 'In-Clinic'
              ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-bold ring-1 ring-emerald-500/30 shadow-2xs'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50',
            disabled && 'opacity-50 cursor-not-allowed pointer-events-none'
          )}
        >
          <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>{copy.inClinic}</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onChangeModality('Telehealth')}
          className={cn(
            'p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer',
            modality === 'Telehealth'
              ? 'bg-blue-50 border-blue-600 text-blue-950 font-bold ring-1 ring-blue-500/30 shadow-2xs'
              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50',
            disabled && 'opacity-50 cursor-not-allowed pointer-events-none'
          )}
        >
          <Video className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{copy.telehealth}</span>
        </button>
      </div>

      {modality === 'Telehealth' && (
        <div className="space-y-1 pt-1 animate-in fade-in duration-200">
          <label className="text-[10px] font-medium text-slate-600 block">
            {copy.meetingLink}
          </label>
          <Input
            type="url"
            disabled={disabled}
            value={meetingLink}
            onChange={(e) => onChangeMeetingLink(e.target.value)}
            placeholder={copy.meetingLinkPlaceholder}
            className="h-8 text-xs font-mono rounded-lg border-blue-200 focus-visible:ring-blue-500 bg-white"
            dir="ltr"
          />
        </div>
      )}
    </div>
  );
}
