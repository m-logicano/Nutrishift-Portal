'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { TvHeroTicketCard } from './TvHeroTicketCard';
import { TvNextInLineCard } from './TvNextInLineCard';
import { TvUpcomingQueueList } from './TvUpcomingQueueList';
import { TvAnnouncementMarquee, type MarqueeViewMode } from './TvAnnouncementMarquee';
import { TvDesignToggle, type TvDesign } from './TvDesignToggle';
import { CustomizeQueueNotesModal } from './CustomizeQueueNotesModal';
import { playHospitalChime, unlockAudioContext, getAudioContext } from '@/lib/audio/hospital-chime';
import { screenWakeLock } from '@/lib/hardware/screen-wake-lock';
import { QUEUE_CONFIG } from '@/config/queue';
import { useVisibilityPolling } from '@/hooks/useVisibilityPolling';
import { cn } from '@/lib/utils';
import type { PatientTvDisplayState } from '@/types/queue-display';

interface PatientTvDualHubViewProps {
  initialState: PatientTvDisplayState;
  clinicId?: string;
  className?: string;
  initialDesign?: TvDesign;
  initialAnnouncementMode?: MarqueeViewMode;
}

export const PatientTvDualHubView: React.FC<PatientTvDualHubViewProps> = ({
  initialState,
  clinicId = 'all',
  className = '',
  initialDesign,
  initialAnnouncementMode,
}) => {
  const [state, setState] = useState<PatientTvDisplayState>(initialState);
  const [design, setDesign] = useState<TvDesign>(initialDesign || 'cinematic');
  const [clockString, setClockString] = useState<string>('');
  const [dateString, setDateString] = useState<string>('');
  const [isAudioUnlocked, setIsAudioUnlocked] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isPulsingTicket, setIsPulsingTicket] = useState<boolean>(false);
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState<boolean>(false);
  const [activeRightTab, setActiveRightTab] = useState<'queue' | 'notes'>('queue');

  const containerRef = useRef<HTMLDivElement>(null);
  const prevTicketRef = useRef<string | null>(initialState.nowServing?.ticketNumber || null);
  const copy = tvDisplayCopy.tv;
  const isCinematic = design === 'cinematic';

  // Synchronize design from localStorage if no server/query initialDesign was specified
  useEffect(() => {
    if (initialDesign) return;
    const saved = localStorage.getItem('nutrishift_tv_design');
    if (saved !== 'luxury' && saved !== 'cinematic') return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setDesign(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [initialDesign]);

  // Synchronize audio context running state post-mount
  useEffect(() => {
    const ctx = getAudioContext();
    if (ctx?.state !== 'running') return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setIsAudioUnlocked(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDesignToggle = (next: TvDesign) => {
    setDesign(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('nutrishift_tv_design', next);
      document.cookie = `nutrishift_tv_design=${next}; path=/; max-age=31536000; SameSite=Lax`;
    }
  };

  // Live Clock & Date
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setClockString(now.toLocaleTimeString('ar-EG-u-nu-latn', { hour12: true }));
      setDateString(
        now.toLocaleDateString('ar-EG-u-nu-latn', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Visibility-aware HTTP GET polling (replaces legacy 10s Server Action polling — Rule 15)
  const pollQueue = useCallback(
    async (signal: AbortSignal): Promise<void> => {
      const res = await fetch(QUEUE_CONFIG.api.displayQueue(clinicId), {
        signal,
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`TV queue display HTTP ${res.status}`);
      }
      const freshState = (await res.json()) as PatientTvDisplayState;
      if (!signal.aborted) {
        setState(freshState);
      }
    },
    [clinicId]
  );

  useVisibilityPolling({
    enabled: true,
    intervalMs: QUEUE_CONFIG.tvDisplay.pollIntervalMs,
    immediate: false,
    label: 'PatientTvDualHubView',
    onPoll: pollQueue,
  });

  // Chime trigger on ticket change
  const triggerCallAlert = useCallback(async () => {
    setIsPulsingTicket(true);
    await playHospitalChime();
    setTimeout(() => setIsPulsingTicket(false), 4000);
  }, []);

  useEffect(() => {
    const currentTicket = state.nowServing?.ticketNumber || null;
    if (currentTicket && prevTicketRef.current && currentTicket !== prevTicketRef.current) {
      triggerCallAlert();
    }
    prevTicketRef.current = currentTicket;
  }, [state.nowServing?.ticketNumber, triggerCallAlert]);

  // Audio Unlock
  const handleUnlockAudio = async () => {
    const unlocked = await unlockAudioContext();
    setIsAudioUnlocked(unlocked);
    if (unlocked) await playHospitalChime();
  };

  // Fullscreen + Wake Lock
  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      try {
        await el.requestFullscreen();
        setIsFullscreen(true);
        await screenWakeLock.acquire();
      } catch { /* Fullscreen blocked */ }
    } else {
      try {
        await document.exitFullscreen();
        setIsFullscreen(false);
        await screenWakeLock.release();
      } catch { /* Exit blocked */ }
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      dir="rtl"
      className={cn(
        'w-full h-full flex flex-col transition-colors duration-500 relative overflow-hidden',
        isCinematic ? 'bg-slate-950 text-white' : 'bg-slate-50 text-slate-900',
        className
      )}
    >
      {/* ── Cinematic ambient background orbs ───────────────────── */}
      {isCinematic && (
        <>
          <div
            className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-indigo-500/12 blur-3xl pointer-events-none"
            style={{ animation: 'float-glow 5s ease-in-out infinite' }}
          />
          <div
            className="absolute top-1/2 -left-32 w-80 h-80 rounded-full bg-cyan-500/8 blur-3xl pointer-events-none"
            style={{ animation: 'float-glow 6s ease-in-out infinite 2s' }}
          />
          <div
            className="absolute -bottom-32 right-1/3 w-72 h-72 rounded-full bg-emerald-500/8 blur-3xl pointer-events-none"
            style={{ animation: 'float-glow 4.5s ease-in-out infinite 1s' }}
          />
        </>
      )}

      {/* ── Floating Staff Controls (auto-hides) ────────────────── */}
      <TvDesignToggle
        design={design}
        onToggle={handleDesignToggle}
        isAudioUnlocked={isAudioUnlocked}
        onUnlockAudio={handleUnlockAudio}
        onTestChime={triggerCallAlert}
        onFullscreen={toggleFullscreen}
        isFullscreen={isFullscreen}
        onCustomize={() => setIsCustomizeModalOpen(true)}
      />

      {/* ── Top Header Bar ────────────────────────────────────────── */}
      <div
        className={cn(
          'flex flex-col sm:flex-row sm:items-center justify-between px-6 md:px-8 pt-5 pb-4 gap-4 relative z-10 shrink-0',
          isCinematic
            ? 'border-b border-slate-800/60'
            : 'border-b border-slate-200'
        )}
      >
        {/* Logo + Clinic name */}
        <div className="flex items-center gap-4 max-w-xl md:max-w-2xl">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-600 to-indigo-700 flex items-center justify-center font-black text-xl text-white shadow-lg shrink-0">
            NS
          </div>
          <div>
            <h2
              className={cn(
                'text-xl md:text-2xl font-black tracking-wide',
                isCinematic ? 'text-white' : 'text-slate-900'
              )}
            >
              {state.clinicNameArabic || copy.centerTitle}
            </h2>
            <p
              className={cn(
                'text-xs md:text-sm font-semibold',
                isCinematic ? 'text-cyan-300' : 'text-teal-800'
              )}
            >
              {copy.centerSubtitle}
            </p>
          </div>
        </div>

        {/* Live Arabic Clock — whitespace-nowrap prevents 'م' wrapping */}
        <div className="text-left font-mono whitespace-nowrap" suppressHydrationWarning>
          <div
            suppressHydrationWarning
            className={cn(
              'text-2xl md:text-3xl font-black tracking-widest tabular-nums',
              isCinematic ? 'text-white' : 'text-slate-900'
            )}
          >
            {clockString || '12:00:00 ص'}
          </div>
          <div
            suppressHydrationWarning
            className={cn(
              'text-xs font-medium',
              isCinematic ? 'text-slate-400' : 'text-slate-600'
            )}
          >
            {dateString}
          </div>
        </div>
      </div>

      {/* ── Main 50/50 Body ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 px-5 md:px-8 py-5 relative z-10 flex-1 min-h-0">

        {/* Left: Active Doctor & NOW SERVING */}
        <div className="lg:col-span-6 flex flex-col">
          <TvHeroTicketCard
            roomNumber={state.roomBadge}
            doctor={state.doctor}
            nowServing={state.nowServing}
            isPulsing={isPulsingTicket}
            design={design}
            className="flex-1"
          />
        </div>

        {/* Right: Queue + Notes */}
        <div
          className={cn(
            'lg:col-span-6 rounded-3xl px-6 md:px-8 py-6 flex flex-col transition-colors duration-500 overflow-hidden',
            isCinematic
              ? 'bg-slate-900/80 border border-slate-800/80 backdrop-blur-sm'
              : 'bg-white border-2 border-slate-200 shadow-xl'
          )}
        >
          {/* Right Panel Header */}
          <div
            className={cn(
              'flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b gap-3 shrink-0',
              isCinematic ? 'border-slate-800' : 'border-slate-200'
            )}
          >
            <div>
              <span
                className={cn(
                  'text-xs font-black uppercase tracking-widest block font-mono mb-0.5',
                  isCinematic ? 'text-cyan-400' : 'text-teal-700'
                )}
              >
                {copy.liveQueueSub}
              </span>
              <h3
                className={cn(
                  'text-2xl font-black',
                  isCinematic ? 'text-white' : 'text-slate-900'
                )}
              >
                {copy.liveQueueHeader}
              </h3>
            </div>

            {/* Tab switcher + waiting count */}
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className={cn(
                  'flex items-center p-1 rounded-xl border gap-1',
                  isCinematic
                    ? 'bg-slate-950 border-slate-800'
                    : 'bg-slate-100 border-slate-200'
                )}
              >
                <button
                  type="button"
                  onClick={() => setActiveRightTab('queue')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer',
                    activeRightTab === 'queue'
                      ? isCinematic
                        ? 'bg-cyan-500 text-slate-950 shadow-sm'
                        : 'bg-emerald-700 text-white shadow-sm'
                      : isCinematic
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  طابور الانتظار
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRightTab('notes')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer',
                    activeRightTab === 'notes'
                      ? isCinematic
                        ? 'bg-cyan-500 text-slate-950 shadow-sm'
                        : 'bg-emerald-700 text-white shadow-sm'
                      : isCinematic
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  📋 تعليمات وملاحظات
                </button>
              </div>

              {activeRightTab === 'queue' && (
                <div
                  className={cn(
                    'hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl border',
                    isCinematic
                      ? 'bg-slate-950 border-slate-800 text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  )}
                >
                  <span className="text-xs font-medium">بالانتظار:</span>
                  <span
                    className={cn(
                      'font-mono font-black text-sm tabular-nums',
                      isCinematic ? 'text-cyan-400' : 'text-teal-800'
                    )}
                  >
                    {copy.waitingCount(state.upcomingStream.length + (state.nextInLine ? 1 : 0))}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto min-h-0 mt-1">
            {activeRightTab === 'queue' ? (
              <>
                <TvNextInLineCard nextTicket={state.nextInLine} design={design} />
                <TvUpcomingQueueList tickets={state.upcomingStream} design={design} />
              </>
            ) : (
              <div className="py-4 space-y-3">
                <div
                  className={cn(
                    'p-3 rounded-xl border flex items-center justify-between text-xs font-bold',
                    isCinematic
                      ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                      : 'bg-teal-50 border-teal-200 text-teal-800'
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    <span>💡</span>
                    <span>تعليمات وإرشادات صالة الانتظار للزيارات والعيادة</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCustomizeModalOpen(true)}
                    className="hover:underline font-semibold cursor-pointer"
                  >
                    تعديل الملاحظات ✎
                  </button>
                </div>

                {state.publicViewNotes && state.publicViewNotes.length > 0 ? (
                  state.publicViewNotes.map((note, index) => (
                    <div
                      key={index}
                      className={cn(
                        'p-4 rounded-2xl border flex items-start gap-3.5 shadow-xs',
                        isCinematic
                          ? 'bg-slate-950/70 border-slate-800 text-slate-100 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-slate-300'
                      )}
                    >
                      <div
                        className={cn(
                          'w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 font-mono shadow-xs tabular-nums',
                          isCinematic
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : 'bg-emerald-600 text-white'
                        )}
                      >
                        {index + 1}
                      </div>
                      <div className="text-xs sm:text-sm font-semibold leading-relaxed pt-0.5">
                        {note}
                      </div>
                    </div>
                  ))
                ) : (
                  <div
                    className={cn(
                      'p-8 rounded-2xl border text-center font-medium text-xs',
                      isCinematic ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
                    )}
                  >
                    لا توجد ملاحظات أو تعليمات عامة مسجلة حالياً
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ── Large High-Visibility QR Code & Mobile Tracking Card ── */}
          <div
            className={cn(
              'mt-3 p-4 rounded-2xl border flex items-center justify-between gap-4 shrink-0 transition-all shadow-md',
              isCinematic
                ? 'bg-slate-950/90 border-indigo-500/30'
                : 'bg-gradient-to-r from-emerald-50/80 via-white to-teal-50/80 border-emerald-200'
            )}
          >
            <div className="flex items-center gap-4">
              {/* Giant high-contrast QR code container */}
              <div
                className={cn(
                  'w-24 h-24 md:w-28 md:h-28 p-2 rounded-2xl bg-white flex items-center justify-center shrink-0 shadow-xl relative overflow-hidden',
                  isCinematic ? 'border-2 border-cyan-400/80 shadow-cyan-500/20' : 'border-2 border-emerald-500 shadow-emerald-500/20'
                )}
              >
                {/* Viewfinder corner guides */}
                <span className="absolute top-1 right-1 w-2.5 h-2.5 border-t-2 border-r-2 border-emerald-600 pointer-events-none" />
                <span className="absolute top-1 left-1 w-2.5 h-2.5 border-t-2 border-l-2 border-emerald-600 pointer-events-none" />
                <span className="absolute bottom-1 right-1 w-2.5 h-2.5 border-b-2 border-r-2 border-emerald-600 pointer-events-none" />
                <span className="absolute bottom-1 left-1 w-2.5 h-2.5 border-b-2 border-l-2 border-emerald-600 pointer-events-none" />

                <QRCodeSVG
                  value={state.mobileTrackingUrl || 'https://nutrishift.app/track'}
                  size={96}
                  level="Q"
                  fgColor="#000000"
                  bgColor="#ffffff"
                />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={cn(
                      'text-xs font-bold px-2 py-0.5 rounded-md uppercase tracking-wider font-mono shrink-0',
                      isCinematic ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30' : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    )}
                  >
                    MOBILE LIVE
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold hidden sm:inline',
                      isCinematic ? 'text-slate-400' : 'text-slate-500'
                    )}
                  >
                    تحديث فوري مباشر
                  </span>
                </div>
                <div
                  className={cn(
                    'text-sm md:text-base font-black',
                    isCinematic ? 'text-white' : 'text-slate-900'
                  )}
                >
                  {copy.mobileQrTitle}
                </div>
                <div
                  className={cn(
                    'text-xs md:text-sm font-semibold mt-0.5 max-w-md',
                    isCinematic ? 'text-slate-300' : 'text-slate-600'
                  )}
                >
                  {copy.mobileQrSubtitle}
                </div>
              </div>
            </div>

            <div className="text-left font-mono shrink-0 hidden lg:flex flex-col items-end">
              <span
                className={cn(
                  'text-xs font-bold px-2.5 py-1 rounded-xl border',
                  isCinematic ? 'bg-slate-900 border-slate-700 text-cyan-400' : 'bg-white border-emerald-200 text-emerald-800 shadow-2xs'
                )}
              >
                NutriShift Live
              </span>
              <span className="text-[10px] text-slate-400 mt-1">بدون تنزيل تطبيق</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom Announcement Marquee ──────────────────────────── */}
      <TvAnnouncementMarquee
        title={state.marqueeTitle}
        announcements={state.marqueeAnnouncements}
        design={design}
        initialMode={initialAnnouncementMode}
      />

      {/* ── Customize Modal ──────────────────────────────────────── */}
      <CustomizeQueueNotesModal
        isOpen={isCustomizeModalOpen}
        onClose={() => setIsCustomizeModalOpen(false)}
        theme={isCinematic ? 'dark' : 'light'}
        initialSettings={{
          marqueeTitle: state.marqueeTitle,
          announcements: state.structuredAnnouncements,
          publicViewNotes: state.publicViewNotes,
        }}
        onSaved={(updated) => {
          setState((prev) => ({
            ...prev,
            marqueeTitle: updated.marqueeTitle,
            publicViewNotes: updated.publicViewNotes,
            structuredAnnouncements: updated.announcements,
            marqueeAnnouncements:
              updated.announcements?.filter((a) => a.active).map((a) => a.text) ||
              prev.marqueeAnnouncements,
          }));
        }}
      />
    </div>
  );
};
