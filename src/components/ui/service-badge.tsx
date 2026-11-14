'use client';

import React from 'react';
import {
  Stethoscope,
  CalendarCheck,
  Clock,
  Sparkles,
  Gift,
  Scale,
  Package,
  Video,
  Activity,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { resolveServicePresentation } from '@/modules/catalog/domain/service-presentation';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

const ICON_MAP: Record<string, LucideIcon> = {
  Stethoscope,
  CalendarCheck,
  Clock,
  Sparkles,
  Gift,
  Scale,
  Package,
  Video,
  Activity,
};

export interface ServiceBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  serviceCode?: string | null;
  fallbackType?: string | null;
  packageId?: string | null;
  locale?: string;
  showDot?: boolean;
  showIcon?: boolean;
  size?: 'xs' | 'sm' | 'md';
}

export function ServiceBadge({
  serviceCode,
  fallbackType,
  packageId,
  locale: explicitLocale,
  showDot = true,
  showIcon = false,
  size = 'xs',
  className,
  ...props
}: ServiceBadgeProps) {
  const { locale: contextLocale } = useSafeLocale();
  const activeLocale = explicitLocale || contextLocale || 'ar';

  const presentation = resolveServicePresentation(
    serviceCode || packageId,
    fallbackType,
    activeLocale
  );

  const IconComponent = ICON_MAP[presentation.iconName] || Activity;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border font-semibold tracking-normal transition-colors select-none leading-none',
        size === 'xs' && 'text-[11px] px-2 py-0.5',
        size === 'sm' && 'text-xs px-2.5 py-1',
        size === 'md' && 'text-sm px-3 py-1.5',
        presentation.badgeClass,
        className
      )}
      title={presentation.name}
      {...props}
    >
      {showDot && (
        <span
          className={cn(
            'rounded-full shrink-0',
            size === 'xs' && 'w-1.5 h-1.5',
            size === 'sm' && 'w-2 h-2',
            size === 'md' && 'w-2.5 h-2.5',
            presentation.dotClass
          )}
          aria-hidden="true"
        />
      )}
      {showIcon && (
        <IconComponent
          className={cn(
            'shrink-0',
            size === 'xs' && 'w-3 h-3',
            size === 'sm' && 'w-3.5 h-3.5',
            size === 'md' && 'w-4 h-4'
          )}
          aria-hidden="true"
        />
      )}
      <span className="truncate">{presentation.name}</span>
    </span>
  );
}
