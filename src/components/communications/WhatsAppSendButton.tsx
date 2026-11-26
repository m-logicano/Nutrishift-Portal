'use client';

import React, { useState, useTransition } from 'react';
import {
  MessageCircle,
  ExternalLink,
  Zap,
  Loader2,
  Check,
  AlertCircle,
  ChevronDown,
  PhoneOff,
  Info,
} from 'lucide-react';
import * as HoverCard from '@radix-ui/react-hover-card';
import { cn } from '@/lib/utils';
import { toWhatsAppE164 } from '@/lib/phone/phone-utils';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NOTIFICATIONS_COPY_EN } from '@/copy/notifications.en';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';

export type WhatsAppButtonShape = 'default' | 'pill' | 'compact' | 'icon';
export type WhatsAppButtonSize = 'default' | 'sm' | 'lg' | 'icon';

export interface WhatsAppSendButtonProps {
  /** Target phone number (any raw format; normalized internally via toWhatsAppE164) */
  phone: string | null | undefined;
  /** Pre-rendered message or factory function for lazy evaluation */
  message?: string | (() => string);
  /**
   * Optional server action callback to perform automatic server-side dispatch.
   * When provided, renders a dual-pathway dropdown (Automatic + Manual wa.me).
   * When omitted, renders a direct wa.me link.
   */
  onAutoSend?: () => Promise<{ success: boolean; error?: string }>;
  /**
   * Optional callback to confirm manual dispatch (e.g. after sending via wa.me).
   * Renders an additional option in the dropdown to mark the message as sent manually.
   */
  onManualConfirm?: () => Promise<{ success: boolean; error?: string }>;
  /** Visual shape: default rounded rectangle, pill, compact, or icon-only */
  shape?: WhatsAppButtonShape;
  /** Size variant following shadcn button conventions */
  size?: WhatsAppButtonSize;
  /** Visual variant: default (emerald), outline, or ghost */
  variant?: 'default' | 'outline' | 'ghost';
  /** Accessible label override (defaults to "واتساب" / "WhatsApp") */
  label?: string;
  /** Disables both automatic and manual pathways */
  disabled?: boolean;
  /** Tooltip text when hovered (especially for icon shape) */
  tooltip?: string;
  /** Additional styling */
  className?: string;
  /** UI locale */
  locale?: 'ar' | 'en';
}

const SHAPE_CLASSES: Record<WhatsAppButtonShape, string> = {
  default: 'rounded-xl font-semibold',
  pill: 'rounded-full font-semibold',
  compact: 'rounded-md text-[11px] font-medium px-2 py-1',
  icon: 'w-8 h-8 rounded-full p-0 flex items-center justify-center shrink-0',
};

const SIZE_CLASSES: Record<WhatsAppButtonSize, string> = {
  default: 'px-3.5 py-2 text-xs',
  sm: 'px-2.5 py-1 text-[11px]',
  lg: 'px-4 py-2.5 text-sm',
  icon: 'w-8 h-8 p-0',
};

export function WhatsAppSendButton({
  phone,
  message,
  onAutoSend,
  onManualConfirm,
  shape = 'default',
  size = 'default',
  variant = 'default',
  label,
  disabled = false,
  tooltip,
  className,
  locale = 'ar',
}: WhatsAppSendButtonProps) {
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const isAr = locale === 'ar';
  const copy = isAr ? NOTIFICATIONS_COPY_AR.whatsAppButton : NOTIFICATIONS_COPY_EN.whatsAppButton;
  const defaultLabel = label ?? copy.defaultLabel;
  const normalized = toWhatsAppE164(phone);
  const isValidPhone = Boolean(normalized);
  const hasPhone = Boolean(phone && phone.trim());

  const resolvedMessage = typeof message === 'function' ? message() : message;
  const waUrl = buildWhatsAppUrl(phone, resolvedMessage);

  const disabledState = disabled || !isValidPhone;
  const shortTooltip = !hasPhone
    ? copy.noPhoneShort
    : !isValidPhone
    ? copy.invalidPhoneShort
    : defaultLabel;
  const resolvedTooltip = tooltip ?? shortTooltip;

  const variantClasses =
    variant === 'outline'
      ? 'border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50'
      : variant === 'ghost'
      ? 'bg-transparent text-emerald-700 hover:bg-emerald-50'
      : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs';

  const handleAutoSend = () => {
    if (!onAutoSend || isPending || disabledState) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        const res = await onAutoSend();
        if (res.success) {
          setFeedback({
            type: 'ok',
            text: copy.sentSuccess,
          });
          setTimeout(() => setFeedback(null), 3000);
        } else {
          setFeedback({
            type: 'err',
            text: res.error || copy.autoSendFailed,
          });
        }
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : copy.sendError,
        });
      }
    });
  };

  const handleManualConfirm = () => {
    if (!onManualConfirm || isPending || disabledState) return;
    setFeedback(null);
    startTransition(async () => {
      try {
        const res = await onManualConfirm();
        if (res.success) {
          setFeedback({
            type: 'ok',
            text: isAr ? 'تم تأكيد الإرسال بنجاح ✓' : 'Marked as sent successfully ✓',
          });
          setTimeout(() => setFeedback(null), 3000);
        } else {
          setFeedback({
            type: 'err',
            text: res.error || (isAr ? 'فشل تأكيد الإرسال' : 'Failed to confirm send'),
          });
        }
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : (isAr ? 'حدث خطأ' : 'Error occurred'),
        });
      }
    });
  };

  // Base button styles
  const baseButtonClass = cn(
    'inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50 cursor-pointer',
    SHAPE_CLASSES[shape],
    shape !== 'icon' && shape !== 'compact' && SIZE_CLASSES[size],
    variantClasses,
    className
  );

  // When disabled -> Render HoverCard with styled explanation
  if (disabledState) {
    const cardTitle = copy.disabledCard.title;
    const cardBadge = copy.disabledCard.badge;
    const cardReason = !hasPhone
      ? copy.disabledCard.noPhoneReason
      : !isValidPhone
      ? copy.disabledCard.invalidPhoneReason
      : (tooltip ?? copy.disabledCard.genericDisabledReason);
    const cardHint = copy.disabledCard.hint;

    return (
      <HoverCard.Root openDelay={150} closeDelay={150}>
        <HoverCard.Trigger asChild>
          <span className="inline-flex cursor-not-allowed">
            <button
              type="button"
              disabled
              className={cn(baseButtonClass, 'opacity-50 cursor-not-allowed pointer-events-none')}
              title={resolvedTooltip}
              aria-label={resolvedTooltip}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              {shape !== 'icon' && (
                <>
                  <span>{defaultLabel}</span>
                  {onAutoSend && <ChevronDown className="w-3 h-3 opacity-80" />}
                </>
              )}
            </button>
          </span>
        </HoverCard.Trigger>
        <HoverCard.Portal>
          <HoverCard.Content
            side="top"
            align="center"
            sideOffset={8}
            collisionPadding={16}
            avoidCollisions
            className={cn(
              'z-50 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xl text-slate-800 text-xs font-sans outline-none animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 select-none',
              isAr ? 'text-right' : 'text-left'
            )}
            dir={isAr ? 'rtl' : 'ltr'}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                {!hasPhone ? (
                  <PhoneOff className="w-4 h-4 text-amber-500 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <span>{cardTitle}</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80">
                {cardBadge}
              </span>
            </div>

            {/* Reason */}
            <p className="text-[11px] text-slate-600 leading-relaxed mb-2.5">
              {cardReason}
            </p>

            {/* Hint */}
            <div className="rounded-lg bg-slate-50 p-2 border border-slate-100 text-[10px] text-slate-500 leading-normal flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
              <span>{cardHint}</span>
            </div>

            <HoverCard.Arrow className="fill-white" />
          </HoverCard.Content>
        </HoverCard.Portal>
      </HoverCard.Root>
    );
  }

  // When onAutoSend is provided -> Render Dual Pathway Dropdown
  if (onAutoSend) {
    return (
      <div className="inline-flex items-center gap-1.5 relative">
        <DropdownMenu dir={isAr ? 'rtl' : 'ltr'}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={baseButtonClass}
              title={resolvedTooltip}
              aria-label={resolvedTooltip}
            >
              {isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : feedback?.type === 'ok' ? (
                <Check className="w-3.5 h-3.5 text-emerald-200" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              {shape !== 'icon' && (
                <>
                  <span>
                    {isPending
                      ? copy.sending
                      : feedback?.type === 'ok'
                      ? copy.sentBadge
                      : defaultLabel}
                  </span>
                  <ChevronDown className="w-3 h-3 opacity-80" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-56 text-right">
            <DropdownMenuLabel>
              {copy.optionsLabel}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            {/* Option 1: Automatic Send */}
            <DropdownMenuItem
              onClick={handleAutoSend}
              disabled={isPending}
              className="gap-2 cursor-pointer text-emerald-800 focus:text-emerald-900 focus:bg-emerald-50"
            >
              <Zap className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="flex-1">
                <div className="font-semibold">{copy.autoSend}</div>
                <div className="text-[10px] text-slate-500">
                  {copy.autoSendDesc}
                </div>
              </div>
            </DropdownMenuItem>

            {/* Option 2: Manual Send via wa.me */}
            {waUrl ? (
              <DropdownMenuItem asChild>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 cursor-pointer text-slate-800 focus:bg-slate-50"
                >
                  <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="flex-1">
                    <div className="font-semibold">
                      {copy.openWhatsApp}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {copy.openWhatsAppDesc}
                    </div>
                  </div>
                </a>
              </DropdownMenuItem>
            ) : null}

            {/* Option 3: Manual Confirmation */}
            {onManualConfirm && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleManualConfirm}
                  disabled={isPending}
                  className="gap-2 cursor-pointer text-slate-700 hover:text-emerald-800 hover:bg-emerald-50 focus:text-emerald-900 focus:bg-emerald-50"
                >
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="flex-1">
                    <div className="font-semibold">
                      {isAr ? 'تأكيد الإرسال يدوياً' : 'Confirm Sent Manually'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isAr
                        ? 'تحديث حالة الاستمارة كمرسلة يدوياً'
                        : 'Mark questionnaire status as sent'}
                    </div>
                  </div>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {feedback && feedback.type === 'err' && (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600"
            title={feedback.text}
          >
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[140px]">{feedback.text}</span>
          </span>
        )}
      </div>
    );
  }

  // When onAutoSend is not provided and enabled -> Direct Link to wa.me
  return (
    <a
      href={waUrl || '#'}
      target="_blank"
      rel="noopener noreferrer"
      className={baseButtonClass}
      title={resolvedTooltip}
      aria-label={resolvedTooltip}
    >
      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
      {shape !== 'icon' && <span>{defaultLabel}</span>}
    </a>
  );
}
