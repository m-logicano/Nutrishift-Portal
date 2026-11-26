'use client';

import React, { useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

export type TvDesign = 'cinematic' | 'luxury';

interface TvDesignToggleProps {
  design: TvDesign;
  onToggle: (design: TvDesign) => void;
  isAudioUnlocked: boolean;
  onUnlockAudio: () => void;
  onTestChime: () => void;
  onFullscreen: () => void;
  isFullscreen: boolean;
  onCustomize: () => void;
}

export const TvDesignToggle: React.FC<TvDesignToggleProps> = ({
  design,
  onToggle,
  isAudioUnlocked,
  onUnlockAudio,
  onTestChime,
  onFullscreen,
  isFullscreen,
  onCustomize,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDark = design === 'cinematic';

  const resetHideTimer = () => {
    setIsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setIsVisible(false), 4500);
  };

  useEffect(() => {
    hideTimerRef.current = setTimeout(() => setIsVisible(false), 4500);
    const handleActivity = () => resetHideTimer();
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('touchstart', handleActivity);
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
    };
  }, []);

  const basePanel = isDark
    ? 'bg-slate-900/90 border border-slate-700/80 backdrop-blur-md text-white'
    : 'bg-white/95 border border-slate-200 backdrop-blur-md text-slate-900 shadow-xl';

  const btn = isDark
    ? 'bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 hover:text-white'
    : 'bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 hover:text-slate-900 shadow-2xs';

  return (
    <div
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 select-none transition-all duration-300"
      onMouseEnter={resetHideTimer}
      onMouseLeave={resetHideTimer}
      onTouchStart={resetHideTimer}
    >
      <div
        className={cn(
          'rounded-2xl p-1.5 px-3 flex items-center gap-2 transition-all duration-300 shadow-2xl',
          basePanel,
          isVisible
            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
            : 'opacity-20 translate-y-[-4px] scale-95 hover:opacity-100 hover:translate-y-0 hover:scale-100 pointer-events-auto'
        )}
      >
        {/* Dark / Light Mode Pill Switcher */}
        <div
          className={cn(
            'flex rounded-xl p-0.5 gap-0.5 relative',
            isDark ? 'bg-slate-950/80 border border-slate-700' : 'bg-slate-100 border border-slate-200'
          )}
        >
          <button
            type="button"
            onClick={() => onToggle('cinematic')}
            className={cn(
              'py-1 px-3 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
              design === 'cinematic'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            )}
            title="الوضع الليلي (Dark Mode)"
          >
            <span>🌙</span>
            <span>Dark (ليلي)</span>
          </button>
          <button
            type="button"
            onClick={() => onToggle('luxury')}
            className={cn(
              'py-1 px-3 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap',
              design === 'luxury'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            )}
            title="الوضع النهاري (Light Mode)"
          >
            <span>☀️</span>
            <span>Light (نهاري)</span>
          </button>
        </div>

        {/* Separator */}
        <div className={cn('w-px h-6', isDark ? 'bg-slate-700' : 'bg-slate-200')} />

        {/* Action Controls */}
        <div className="flex items-center gap-1.5">
          {!isAudioUnlocked && (
            <button
              type="button"
              onClick={onUnlockAudio}
              className="py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer bg-amber-500/20 hover:bg-amber-500 border border-amber-500/50 text-amber-300 hover:text-slate-950 animate-pulse whitespace-nowrap"
              title="تفعيل الصوت"
            >
              <span>🔔</span>
              <span>تفعيل الصوت</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTestChime}
            className={cn(
              'py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap',
              btn
            )}
            title="تجربة رنة الجرس الصوتي"
          >
            <span>🔔</span>
            <span className="hidden sm:inline">تجربة الجرس</span>
          </button>

          <button
            type="button"
            onClick={onCustomize}
            className={cn(
              'py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap',
              btn
            )}
            title="تخصيص تنبيهات وملاحظات العيادة"
          >
            <span>⚙️</span>
            <span className="hidden sm:inline">التنبيهات</span>
          </button>

          <button
            type="button"
            onClick={onFullscreen}
            className={cn(
              'py-1 px-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap',
              isDark
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md'
            )}
            title="تفعيل / إلغاء ملء الشاشة"
          >
            <span>{isFullscreen ? '⤡' : '⛶'}</span>
            <span className="hidden md:inline">{isFullscreen ? 'إلغاء ملء الشاشة' : 'ملء الشاشة'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
