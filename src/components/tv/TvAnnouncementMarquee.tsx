'use client';

import React, { useState, useEffect } from 'react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { cn } from '@/lib/utils';
import type { TvDesign } from './TvDesignToggle';

export type MarqueeViewMode = 'marquee' | 'fade' | 'cards';

interface TvAnnouncementMarqueeProps {
  title?: string;
  announcements?: string[];
  className?: string;
  design?: TvDesign;
  initialMode?: MarqueeViewMode;
}

export const TvAnnouncementMarquee: React.FC<TvAnnouncementMarqueeProps> = ({
  title,
  announcements,
  className = '',
  design = 'cinematic',
  initialMode,
}) => {
  const copy = tvDisplayCopy.tv;
  const isDark = design === 'cinematic';
  const displayTitle = title?.trim() || copy.announcementsTitle;
  const items =
    announcements && announcements.length > 0
      ? announcements
      : [...copy.defaultMarqueeAnnouncements];

  // Presentation mode state: 'marquee' | 'fade' | 'cards'
  const [mode, setMode] = useState<MarqueeViewMode>(initialMode || 'marquee');

  // Synchronize announcement mode from localStorage if not provided via server/query
  useEffect(() => {
    if (initialMode) return;
    const saved = localStorage.getItem('nutrishift_tv_announcement_mode');
    if (saved !== 'marquee' && saved !== 'fade' && saved !== 'cards') return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setMode(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [initialMode]);

  // Marquee scroll direction: 'to-left' | 'to-right'
  const [scrollDirection, setScrollDirection] = useState<'to-left' | 'to-right'>('to-left');

  // Fade carousel active index
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  const handleModeChange = (newMode: MarqueeViewMode) => {
    setMode(newMode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('nutrishift_tv_announcement_mode', newMode);
      document.cookie = `nutrishift_tv_announcement_mode=${newMode}; path=/; max-age=31536000; SameSite=Lax`;
    }
  };

  // Carousel slide timer (6s per announcement)
  useEffect(() => {
    if (mode !== 'fade') return;
    const interval = setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % items.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [mode, items.length]);

  // Duplicate for seamless loop
  const baseText = items.join('      ✦      ');
  const loopText = baseText + '      ✦      ' + baseText;

  return (
    <div
      dir="rtl"
      className={cn(
        'relative z-10 flex items-center gap-0 overflow-hidden shrink-0 border-t transition-all duration-300',
        isDark
          ? 'bg-slate-950/95 border-indigo-500/30 text-slate-100 shadow-[0_-10px_30px_-5px_rgba(15,23,42,0.8)]'
          : 'bg-emerald-700 border-emerald-600 text-white shadow-lg',
        mode === 'cards' ? 'min-h-[88px] py-2' : 'h-20 min-h-[80px]',
        className
      )}
    >
      {/* ── 1. Prominent Title Badge (Twice Larger) ─────────────────── */}
      <div
        className={cn(
          'flex items-center gap-2.5 px-6 font-black text-lg md:text-xl shrink-0 h-full z-20 shadow-md',
          isDark
            ? 'bg-gradient-to-r from-cyan-500 to-teal-400 text-slate-950'
            : 'bg-white text-emerald-900 border-l border-emerald-600'
        )}
      >
        <span className="text-2xl md:text-3xl animate-bounce">📢</span>
        <span className="tracking-wide whitespace-nowrap">{displayTitle}</span>
      </div>

      {/* Separator Accent */}
      <div
        className={cn(
          'w-1 h-full shrink-0',
          isDark ? 'bg-indigo-500/50' : 'bg-emerald-600'
        )}
      />

      {/* ── 2. Main Announcement Display Content ────────────────────── */}
      <div className="overflow-hidden flex-1 h-full flex items-center px-4 relative">
        {/* MODE A: Continuous Running Marquee (RTL Flow) */}
        {mode === 'marquee' && (
          <div className="overflow-hidden w-full flex items-center">
            <div
              className="inline-block whitespace-nowrap text-lg md:text-xl font-bold tracking-wide"
              style={{
                animation: `${
                  scrollDirection === 'to-left' ? 'marquee-rtl-to-left' : 'marquee-rtl-to-right'
                } 35s linear infinite`,
              }}
            >
              {loopText}
            </div>
          </div>
        )}

        {/* MODE B: Slide & Fade Single Highlight Carousel */}
        {mode === 'fade' && (
          <div className="w-full flex flex-col justify-center h-full relative">
            <div
              key={activeSlideIndex}
              className="flex items-center justify-between gap-4 w-full"
              style={{ animation: 'slide-fade-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) both' }}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <span
                  className={cn(
                    'w-7 h-7 rounded-lg flex items-center justify-center font-mono font-black text-xs shrink-0',
                    isDark ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40' : 'bg-emerald-800 text-white'
                  )}
                >
                  {activeSlideIndex + 1}/{items.length}
                </span>
                <p className="text-lg md:text-xl font-bold truncate">
                  {items[activeSlideIndex]}
                </p>
              </div>

              {/* Progress Dots */}
              <div className="flex items-center gap-1.5 shrink-0 hidden sm:flex">
                {items.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlideIndex(idx)}
                    className={cn(
                      'h-2.5 rounded-full transition-all cursor-pointer',
                      activeSlideIndex === idx
                        ? isDark
                          ? 'w-7 bg-cyan-400'
                          : 'w-7 bg-white'
                        : isDark
                        ? 'w-2.5 bg-slate-700 hover:bg-slate-500'
                        : 'w-2.5 bg-emerald-600/60 hover:bg-emerald-600'
                    )}
                    aria-label={`تنبيه رقم ${idx + 1}`}
                  />
                ))}
              </div>
            </div>

            {/* Countdown Progress Line */}
            <div
              key={`progress-${activeSlideIndex}`}
              className={cn(
                'absolute bottom-0 right-0 h-1 rounded-full',
                isDark ? 'bg-cyan-400/80' : 'bg-white/80'
              )}
              style={{ animation: 'progress-countdown 6s linear forwards' }}
            />
          </div>
        )}

        {/* MODE C: Multi-Card Static Grid */}
        {mode === 'cards' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 w-full py-1">
            {items.slice(0, 3).map((item, idx) => (
              <div
                key={idx}
                className={cn(
                  'px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs md:text-sm font-bold shadow-xs',
                  isDark
                    ? 'bg-slate-900/90 border-slate-700/80 text-slate-100 hover:border-cyan-400/50'
                    : 'bg-emerald-800/90 border-emerald-600 text-white'
                )}
              >
                <span
                  className={cn(
                    'w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono shrink-0 font-black',
                    isDark ? 'bg-cyan-500 text-slate-950' : 'bg-white text-emerald-900'
                  )}
                >
                  {idx + 1}
                </span>
                <span className="line-clamp-2 leading-snug">{item}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── 3. Interactive Mode Switcher Buttons ───────────────────── */}
      <div
        className={cn(
          'flex items-center gap-1.5 px-3 py-1.5 shrink-0 z-20 border-r',
          isDark ? 'border-slate-800 bg-slate-950/80' : 'border-emerald-600 bg-emerald-800/50'
        )}
      >
        {/* Scroll direction toggle (only in marquee mode) */}
        {mode === 'marquee' && (
          <button
            type="button"
            onClick={() =>
              setScrollDirection((prev) => (prev === 'to-left' ? 'to-right' : 'to-left'))
            }
            className={cn(
              'px-2 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer border',
              isDark
                ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-cyan-300'
                : 'bg-emerald-900/80 hover:bg-emerald-900 border-emerald-500 text-white'
            )}
            title={
              scrollDirection === 'to-left'
                ? 'اتجاه الحركة: يمين إلى يسار (RTL الطبيعي)'
                : 'اتجاه الحركة: يسار إلى يمين'
            }
          >
            <span>{scrollDirection === 'to-left' ? '⟵' : '⟶'}</span>
            <span className="hidden xl:inline">اتجاه RTL</span>
          </button>
        )}

        {/* 3 View Mode Pills */}
        <div
          className={cn(
            'flex items-center p-0.5 rounded-xl border gap-0.5',
            isDark ? 'bg-slate-900 border-slate-700' : 'bg-emerald-900/70 border-emerald-600'
          )}
        >
          <button
            type="button"
            onClick={() => handleModeChange('marquee')}
            className={cn(
              'px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1',
              mode === 'marquee'
                ? isDark
                  ? 'bg-cyan-500 text-slate-950 shadow-xs'
                  : 'bg-white text-emerald-900 shadow-xs'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-emerald-200 hover:text-white'
            )}
            title="نمط 1: شريط متحرك أفقي"
          >
            <span>⟷</span>
            <span className="hidden lg:inline">شريط متحرك</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('fade')}
            className={cn(
              'px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1',
              mode === 'fade'
                ? isDark
                  ? 'bg-cyan-500 text-slate-950 shadow-xs'
                  : 'bg-white text-emerald-900 shadow-xs'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-emerald-200 hover:text-white'
            )}
            title="نمط 2: تبديل تدريجي للشرائح"
          >
            <span>⟳</span>
            <span className="hidden lg:inline">تبديل هادئ</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeChange('cards')}
            className={cn(
              'px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1',
              mode === 'cards'
                ? isDark
                  ? 'bg-cyan-500 text-slate-950 shadow-xs'
                  : 'bg-white text-emerald-900 shadow-xs'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-emerald-200 hover:text-white'
            )}
            title="نمط 3: بطاقات ثابتة مميزة"
          >
            <span>☷</span>
            <span className="hidden lg:inline">بطاقات ثابتة</span>
          </button>
        </div>
      </div>
    </div>
  );
};
