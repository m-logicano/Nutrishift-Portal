'use client';

import React from 'react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { cn } from '@/lib/utils';
import type { ActiveCallingTicket } from '../../../specs/025-doctor-duty-card-and-tv-signage/contracts/patient-tv-display.contract';
import type { DoctorDutyTelemetry } from '../../../specs/025-doctor-duty-card-and-tv-signage/contracts/doctor-duty-telemetry.contract';
import type { TvDesign } from './TvDesignToggle';

interface TvHeroTicketCardProps {
  roomNumber: string;
  doctor: DoctorDutyTelemetry;
  nowServing: ActiveCallingTicket | null;
  className?: string;
  isPulsing?: boolean;
  design?: TvDesign;
}

function getDisplayClinicTitle(raw: string): { badge: string; title: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '--' || trimmed.toLowerCase() === 'all' || trimmed.length > 8) {
    return {
      badge: 'CURRENT ACTIVE CLINIC',
      title: 'العيادة الرئيسية',
    };
  }
  return {
    badge: `ROOM MONITOR [${trimmed}]`,
    title: `عيادة رقم [${trimmed}]`,
  };
}

export const TvHeroTicketCard: React.FC<TvHeroTicketCardProps> = ({
  roomNumber,
  doctor,
  nowServing,
  className = '',
  isPulsing = false,
  design = 'cinematic',
}) => {
  const copy = tvDisplayCopy.tv;
  const isCinematic = design === 'cinematic';
  const clinicInfo = getDisplayClinicTitle(roomNumber);

  // Doctor status badge
  const getDoctorStatusBadge = () => {
    switch (doctor.status) {
      case 'in_consultation':
        return (
          <span
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 rounded-full font-bold text-xs sm:text-sm',
              isCinematic
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                : 'bg-emerald-100 text-emerald-900 border-2 border-emerald-400'
            )}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span
                className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"
                style={{ animation: 'status-ping 1s cubic-bezier(0,0,0.2,1) infinite' }}
              />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            {copy.doctorInRoom}
          </span>
        );
      case 'break':
        return (
          <span
            className={cn(
              'px-4 py-2 rounded-full font-bold text-xs sm:text-sm',
              isCinematic
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                : 'bg-amber-100 text-amber-900 border-2 border-amber-400'
            )}
          >
            {copy.doctorOnBreak}
          </span>
        );
      case 'delayed':
      default:
        return (
          <span
            className={cn(
              'px-4 py-2 rounded-full font-bold text-xs sm:text-sm',
              isCinematic
                ? 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                : 'bg-rose-100 text-rose-900 border-2 border-rose-400'
            )}
          >
            {copy.doctorDelayed}
          </span>
        );
    }
  };

  if (isCinematic) {
    return (
      <div
        dir="rtl"
        className={cn(
          'rounded-3xl flex flex-col justify-between relative overflow-hidden transition-all duration-500',
          'bg-gradient-to-br from-slate-950 via-indigo-950/60 to-slate-950',
          'border-2',
          isPulsing
            ? 'border-emerald-500/80 shadow-[0_0_60px_-10px_rgba(16,185,129,0.6)]'
            : 'border-indigo-500/30 shadow-[0_0_40px_-15px_rgba(99,102,241,0.3)]',
          'p-6 md:p-8',
          className
        )}
      >
        {/* Ambient glow orbs */}
        <div
          className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none"
          style={{ animation: 'float-glow 4s ease-in-out infinite' }}
        />
        <div
          className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none"
          style={{ animation: 'float-glow 5s ease-in-out infinite 1.5s' }}
        />

        {/* Clinic Room Header */}
        <div className="flex items-center justify-between pb-4 border-b border-indigo-500/25 relative z-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest block font-mono text-indigo-400 mb-1">
              {clinicInfo.badge}
            </span>
            <h3 className="text-3xl md:text-4xl font-black text-white">
              {clinicInfo.title}
            </h3>
          </div>
          {getDoctorStatusBadge()}
        </div>

        {/* Doctor Information — frosted glass */}
        <div className="flex items-center gap-4 my-5 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm relative z-10">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/30 border border-indigo-400/50 flex items-center justify-center font-black text-2xl shrink-0 shadow-lg">
            🩺
          </div>
          <div>
            <h4 className="text-xl font-black text-white">{doctor.practitionerName}</h4>
            <p className="text-sm font-semibold text-indigo-300 mt-0.5">{doctor.specialityArabic}</p>
          </div>
        </div>

        {/* NOW SERVING hero container */}
        <div
          className={cn(
            'text-center py-6 md:py-10 px-4 rounded-2xl border-2 my-2 shadow-inner relative overflow-hidden z-10',
            'bg-slate-950 border-indigo-500/40'
          )}
          key={nowServing?.ticketNumber ?? 'empty'}
          style={{ animation: 'ticket-arrive 0.45s ease-out' }}
        >
          {/* inner glow consistent with cinematic palette */}
          <div className="absolute inset-0 bg-gradient-to-t from-indigo-500/15 via-cyan-500/5 to-transparent pointer-events-none rounded-2xl" />

          <span className="text-xs md:text-sm font-black text-teal-400 uppercase tracking-widest block mb-2 font-mono">
            {copy.nowServingHeader}
          </span>

          {nowServing ? (
            <>
              <div className="font-mono text-7xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 tracking-wider my-2 drop-shadow-lg tabular-nums">
                {nowServing.ticketNumber}
              </div>
              <div className="text-xl md:text-3xl font-black text-white mt-2">
                {nowServing.patientName}
              </div>
              <div className="inline-flex items-center gap-2 mt-4 px-5 py-2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-sm font-bold">
                <span>➔</span>
                <span>{copy.pleaseEnterDoor(nowServing.targetDoorArabic)}</span>
              </div>
            </>
          ) : (
            <div className="py-6">
              <div className="text-6xl font-mono font-bold text-slate-600 my-3">—</div>
              <div className="text-xl font-bold text-slate-400">{copy.noActiveConsultation}</div>
              <p className="text-sm text-slate-500 mt-2">{copy.clinicReadyForNext}</p>
            </div>
          )}
        </div>

        {/* Footer — elapsed + shift times */}
        <div className="pt-4 border-t border-indigo-500/20 flex items-center justify-between text-xs text-slate-400 relative z-10">
          <div className="flex items-center gap-2 font-medium">
            <span>{copy.consultationElapsedLabel}:</span>
            <span className="font-mono font-bold text-cyan-300 tabular-nums">
              {nowServing?.elapsedConsultationMinutes ?? 0} دقيقة
            </span>
          </div>
          <div className="font-mono font-bold tabular-nums">
            {copy.roomDutyLabel}:{' '}
            {doctor.shiftStart && doctor.shiftStart !== '--' && doctor.shiftEnd && doctor.shiftEnd !== '--'
              ? `${doctor.shiftStart} — ${doctor.shiftEnd}`
              : '--'}
          </div>
        </div>
      </div>
    );
  }

  // ── LUXURY (Clinical Light) variant ───────────────────────────────────────
  return (
    <div
      dir="rtl"
      className={cn(
        'rounded-3xl flex flex-col justify-between transition-all duration-500',
        'bg-white border-2',
        isPulsing
          ? 'border-emerald-500 shadow-[0_0_50px_-5px_rgba(16,185,129,0.4)]'
          : 'border-emerald-200 shadow-xl',
        'p-6 md:p-8',
        className
      )}
    >
      {/* Clinic Room Header */}
      <div className="flex items-center justify-between pb-4 border-b-2 border-emerald-100">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest block font-mono text-emerald-700 mb-1">
            {clinicInfo.badge}
          </span>
          <h3 className="text-3xl md:text-4xl font-black text-slate-900">
            {clinicInfo.title}
          </h3>
        </div>
        {getDoctorStatusBadge()}
      </div>

      {/* Doctor card */}
      <div className="flex items-center gap-4 my-5 p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-100">
        <div className="w-14 h-14 rounded-2xl bg-emerald-600 flex items-center justify-center font-black text-2xl shrink-0 shadow-md">
          🩺
        </div>
        <div>
          <h4 className="text-xl font-black text-slate-900">{doctor.practitionerName}</h4>
          <p className="text-sm font-semibold text-emerald-800 mt-0.5">{doctor.specialityArabic}</p>
        </div>
      </div>

      {/* NOW SERVING hero */}
      <div
        className="text-center py-6 md:py-10 px-4 rounded-2xl border-2 border-emerald-500/80 my-2 bg-gradient-to-b from-slate-900 to-slate-950 relative overflow-hidden"
        key={nowServing?.ticketNumber ?? 'empty'}
        style={{ animation: 'ticket-arrive 0.45s ease-out' }}
      >
        {/* inner glow consistent with clinical luxury palette */}
        <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/20 via-teal-500/5 to-transparent pointer-events-none rounded-2xl" />

        <span className="text-xs md:text-sm font-black text-teal-400 uppercase tracking-widest block mb-2 font-mono">
          {copy.nowServingHeader}
        </span>

        {nowServing ? (
          <>
            <div className="font-mono text-7xl md:text-9xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 tracking-wider my-2 drop-shadow-lg tabular-nums">
              {nowServing.ticketNumber}
            </div>
            <div className="text-xl md:text-3xl font-black text-white mt-2">
              {nowServing.patientName}
            </div>
            <div className="inline-flex items-center gap-2 mt-4 px-5 py-2 rounded-full bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 text-sm font-bold">
              <span>➔</span>
              <span>{copy.pleaseEnterDoor(nowServing.targetDoorArabic)}</span>
            </div>
          </>
        ) : (
          <div className="py-6">
            <div className="text-6xl font-mono font-bold text-slate-500 my-3">—</div>
            <div className="text-xl font-bold text-slate-300">{copy.noActiveConsultation}</div>
            <p className="text-sm text-slate-500 mt-2">{copy.clinicReadyForNext}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-4 border-t-2 border-emerald-100 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-2 font-medium">
          <span>{copy.consultationElapsedLabel}:</span>
          <span className="font-mono font-bold text-emerald-800 tabular-nums">
            {nowServing?.elapsedConsultationMinutes ?? 0} دقيقة
          </span>
        </div>
        <div className="font-mono font-bold text-slate-600 tabular-nums">
          {copy.roomDutyLabel}:{' '}
          {doctor.shiftStart && doctor.shiftStart !== '--' && doctor.shiftEnd && doctor.shiftEnd !== '--'
            ? `${doctor.shiftStart} — ${doctor.shiftEnd}`
            : '--'}
        </div>
      </div>
    </div>
  );
};
