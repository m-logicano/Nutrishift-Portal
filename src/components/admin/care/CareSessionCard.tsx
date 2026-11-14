'use client';

import React from 'react';
import Link from 'next/link';
import {
  Video,
  Stethoscope,
  Clock,
  FileText,
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageCircle,
  MapPin,
  DoorOpen,
  Megaphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { CARE_CONFIG } from '@/config/care';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import type {
  CareSession,
  CareModality,
  CareSessionStatus,
} from '@/modules/care/domain/care-session.types';

interface Props {
  session: CareSession;
  onUpdateStatus?: (
    sessionId: string,
    status: CareSessionStatus,
    modality: CareModality
  ) => void;
}

const TIER_COLORS: Record<string, string> = {
  free: 'bg-slate-100 text-slate-700 border-slate-200',
  basic: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  comprehensive: 'bg-blue-100 text-blue-800 border-blue-200',
  intensive: 'bg-purple-100 text-purple-800 border-purple-200',
  vip: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
};

const STATUS_BADGE_STYLES: Record<CareSessionStatus, string> = {
  scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  waiting: 'bg-amber-50 text-amber-800 border-amber-200 animate-pulse',
  in_consultation:
    'bg-emerald-50 text-emerald-700 border-emerald-200 animate-pulse font-bold',
  completed: 'bg-slate-100 text-slate-600 border-slate-200',
  no_show: 'bg-red-50 text-red-700 border-red-200',
};

export function CareSessionCard({ session, onUpdateStatus }: Props) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const isClinic = session.modality === CARE_CONFIG.modalities.clinic;
  const statusLabel = copy.statuses[session.status];
  const statusStyle = STATUS_BADGE_STYLES[session.status];
  const waUrl = buildWhatsAppUrl(session.patientPhone);

  return (
    <Card
      className={cn(
        'rounded-xl border transition-all hover:shadow-md bg-white',
        session.status === 'in_consultation'
          ? 'border-emerald-500 ring-2 ring-emerald-500/20'
          : 'border-slate-200'
      )}
    >
      <CardContent className="p-4 space-y-3">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs',
                isClinic
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-sky-50 text-sky-600'
              )}
            >
              {isClinic ? (
                <Stethoscope className="w-4 h-4" />
              ) : (
                <Video className="w-4 h-4" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-900">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>{session.slotStartTime}</span>
                <span className="text-[11px] text-slate-500 font-sans">
                  ({session.durationMinutes} {copy.online.sessions.duration})
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {session.practitionerName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {session.modality === CARE_CONFIG.modalities.online ? (
              <span
                className={cn(
                  'text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                  TIER_COLORS[session.subscriptionTier]
                )}
              >
                {copy.tiers[session.subscriptionTier]}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-800 border-emerald-200">
                <MapPin className="w-3 h-3" />
                <span>{session.branchName}</span>
              </span>
            )}
            <span
              className={cn(
                'text-[10px] font-semibold px-2 py-0.5 rounded-full border',
                statusStyle
              )}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Physical Clinic Telemetry Strip */}
        {isClinic &&
          (session.queueSequence ||
            session.examinationRoom ||
            session.checkInTimestamp) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 bg-emerald-50/50 border border-emerald-100 rounded-lg px-2.5 py-1.5">
              {session.queueSequence && (
                <span className="font-bold font-mono text-emerald-800">
                  {copy.clinic.sessions.queueSeq}: #{session.queueSequence}
                </span>
              )}
              {session.examinationRoom && (
                <span className="inline-flex items-center gap-1 text-slate-700">
                  <DoorOpen className="w-3 h-3 text-emerald-600" />
                  <span>
                    {copy.clinic.sessions.room}: {session.examinationRoom}
                  </span>
                </span>
              )}
              {session.checkInTimestamp && (
                <span className="text-slate-500 font-mono">
                  {copy.clinic.sessions.checkedInAt}:{' '}
                  {session.checkInTimestamp}
                </span>
              )}
            </div>
          )}

        {/* Patient Details */}
        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/admin/patients/${encodeURIComponent(session.patientId)}`}
              className="font-bold text-sm text-slate-900 hover:text-emerald-700 truncate block transition-colors"
            >
              {session.patientName}
            </Link>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono mt-0.5">
              <span>{session.patientPhone}</span>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1 text-[11px] font-sans font-semibold"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>WhatsApp</span>
                </a>
              )}
            </div>
          </div>

          {session.modality === CARE_CONFIG.modalities.online &&
            session.linkedAssessmentId && (
              <Link
                href={`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(session.linkedAssessmentId)}`}
                className="inline-flex items-center h-7 px-2 text-xs text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md shrink-0 gap-1 font-medium"
              >
                <FileText className="w-3 h-3 text-slate-500" />
                <span>{copy.online.sessions.viewAssessment}</span>
              </Link>
            )}
        </div>

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 flex-wrap">
          {session.modality === CARE_CONFIG.modalities.online ? (
            session.meetingLink ? (
              <a
                href={session.meetingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-all shadow-sm"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{copy.online.sessions.joinMeeting}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="text-[11px] text-slate-400 italic">
                {copy.online.sessions.noMeetingLink}
              </span>
            )
          ) : session.status === 'scheduled' || session.status === 'waiting' ? (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                onUpdateStatus?.(
                  session.id,
                  'in_consultation',
                  session.modality
                )
              }
              className="h-7 px-3 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>{copy.clinic.sessions.callPatient}</span>
            </Button>
          ) : (
            <span className="text-[11px] font-semibold text-emerald-700">
              {session.status === 'in_consultation'
                ? copy.clinic.sessions.inConsultation
                : copy.clinic.sessions.completed}
            </span>
          )}

          <div className="flex items-center gap-1">
            {session.status !== 'completed' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  onUpdateStatus?.(session.id, 'completed', session.modality)
                }
                className="h-7 px-2 text-[11px] text-emerald-700 hover:bg-emerald-50 rounded gap-1"
                title={copy.online.sessions.markCompleted}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{copy.online.sessions.markCompleted}</span>
              </Button>
            )}
            {session.status !== 'no_show' && session.status !== 'completed' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  onUpdateStatus?.(session.id, 'no_show', session.modality)
                }
                className="h-7 px-2 text-[11px] text-slate-400 hover:text-red-600 hover:bg-red-50 rounded gap-1"
                title={copy.online.sessions.markMissed}
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{copy.online.sessions.markMissed}</span>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
