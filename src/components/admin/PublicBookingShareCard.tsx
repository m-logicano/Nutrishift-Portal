'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  Globe,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Info,
  X,
} from 'lucide-react';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { fetchRenderedTemplateForAdmin } from '@/lib/templates/render-client';
import type { PublicBookingShareProps } from '../../../specs/033-public-booking-share-card/contracts/public-booking-share.contract';

const subscribeNoop = () => () => {};

export function PublicBookingShareCard({
  className,
  defaultCollapsed = false,
  onClose,
}: PublicBookingShareProps) {
  const { locale } = useSafeLocale();
  const activeLocale = locale === 'en' ? 'en' : 'ar';
  const copy = APPOINTMENTS_COPY[activeLocale].publicBookingShare;

  const [copied, setCopied] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const copyTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const origin = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => ''
  );

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const bookingPath = APPOINTMENTS_CONFIG.routes.publicBooking;
  const fullUrl = origin ? `${origin}${bookingPath}` : bookingPath;
  const handleWhatsAppShare = async () => {
    const rendered = await fetchRenderedTemplateForAdmin({
      keyOrId: 'appointments.public_booking_share',
      channel: 'whatsapp',
      locale: activeLocale,
      variables: { bookingUrl: fullUrl },
    });
    if (!rendered) return;
    const url = `https://wa.me/?text=${encodeURIComponent(rendered)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(fullUrl);
      }
      setCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('[PublicBookingShareCard] Copy failed:', err);
    }
  };

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/70 via-white to-teal-50/40 p-4 sm:p-5 shadow-2xs transition-all duration-200',
        className
      )}
    >
      {/* Collapsed State Header / Summary */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <Globe className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 shrink-0">
                {copy.badge}
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 shrink-0">
                {copy.title}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200/90 px-2.5 py-0.5 text-xs text-slate-700 font-medium max-w-full">
                <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span>({copy.note})</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Quick copy when collapsed */}
          {isCollapsed && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleCopy}
              className="h-8 gap-1.5 rounded-lg border-emerald-200 text-xs font-bold text-emerald-700 hover:bg-emerald-100/60"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? copy.copiedFeedback : copy.copyLinkBtn}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={copy.collapseTooltip}
            className="h-8 w-8 rounded-lg text-slate-500 hover:bg-slate-200/50"
          >
            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>

          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label={copy.closeBtn}
              className="h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Expanded Content */}
      {!isCollapsed && (
        <div className="mt-3.5 border-t border-emerald-100/80 pt-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Display URL pill (20% bigger font & padding with full-width flex) */}
            <div className="flex flex-1 min-w-0 items-center gap-2.5 overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 px-4 py-2.5 min-h-[42px] font-mono text-sm text-slate-800 shadow-2xs">
              <span className="text-base select-none">🔗</span>
              <span className="truncate select-all font-semibold tracking-tight">{fullUrl}</span>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <Button
                type="button"
                onClick={handleCopy}
                className={cn(
                  'h-9 gap-1.5 rounded-xl text-xs font-bold text-white shadow-xs transition-all cursor-pointer',
                  copied ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-emerald-600 hover:bg-emerald-700'
                )}
              >
                {copied ? <Check className="h-4 w-4 text-emerald-200" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? copy.copiedFeedback : copy.copyLinkBtn}</span>
              </Button>

              <button
                type="button"
                onClick={() => void handleWhatsAppShare()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-teal-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-teal-700 transition-colors cursor-pointer"
              >
                <MessageCircle className="h-4 w-4" />
                <span>{copy.shareWhatsappBtn}</span>
              </button>

              <Link
                href={bookingPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                <span>{copy.openPageBtn}</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
