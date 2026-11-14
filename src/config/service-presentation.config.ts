/**
 * Configuration: Centralized Service Presentation & Styling Tokens
 * Defines semantic categories, color badges, indicators, and icon keys.
 * Client-safe, WCAG AA contrast compliant.
 */

export type ServiceCategory =
  | 'consultation'   // Initial consultation (كشف تغذية)
  | 'follow_up_1'    // First follow-up (متابعة تغذية أولى)
  | 'follow_up_2'    // Second follow-up (متابعة تغذية ثانية)
  | 'vip'            // VIP consultation (كشف مميز)
  | 'free'           // Exception / Free consultation
  | 'inbody_scan'    // Diagnostic scan / InBody
  | 'package'        // Comprehensive package session / subscription unit
  | 'online'         // Online Care / remote session
  | 'general';       // Auxiliary or standard clinical item

export interface ServiceColorToken {
  category: ServiceCategory;
  badge: string;
  dot: string;
  border: string;
  subtleBg: string;
  iconName:
    | 'Stethoscope'
    | 'CalendarCheck'
    | 'Clock'
    | 'Sparkles'
    | 'Gift'
    | 'Scale'
    | 'Package'
    | 'Video'
    | 'Activity';
}

export const SERVICE_CATEGORY_TOKENS: Record<ServiceCategory, ServiceColorToken> = {
  consultation: {
    category: 'consultation',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    dot: 'bg-emerald-500',
    border: 'border-emerald-400',
    subtleBg: 'bg-emerald-50/30 dark:bg-emerald-950/20',
    iconName: 'Stethoscope',
  },
  follow_up_1: {
    category: 'follow_up_1',
    badge: 'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
    dot: 'bg-sky-500',
    border: 'border-sky-400',
    subtleBg: 'bg-sky-50/30 dark:bg-sky-950/20',
    iconName: 'CalendarCheck',
  },
  follow_up_2: {
    category: 'follow_up_2',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
    dot: 'bg-indigo-500',
    border: 'border-indigo-400',
    subtleBg: 'bg-indigo-50/30 dark:bg-indigo-950/20',
    iconName: 'Clock',
  },
  vip: {
    category: 'vip',
    badge: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500',
    border: 'border-amber-400',
    subtleBg: 'bg-amber-50/30 dark:bg-amber-950/20',
    iconName: 'Sparkles',
  },
  free: {
    category: 'free',
    badge: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dot: 'bg-slate-400',
    border: 'border-slate-400',
    subtleBg: 'bg-slate-50/50 dark:bg-slate-900/20',
    iconName: 'Gift',
  },
  inbody_scan: {
    category: 'inbody_scan',
    badge: 'bg-teal-50 text-teal-800 border-teal-300 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800',
    dot: 'bg-teal-500',
    border: 'border-teal-400',
    subtleBg: 'bg-teal-50/30 dark:bg-teal-950/20',
    iconName: 'Scale',
  },
  package: {
    category: 'package',
    badge: 'bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800',
    dot: 'bg-purple-500',
    border: 'border-purple-400',
    subtleBg: 'bg-purple-50/30 dark:bg-purple-950/20',
    iconName: 'Package',
  },
  online: {
    category: 'online',
    badge: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
    dot: 'bg-rose-500',
    border: 'border-rose-400',
    subtleBg: 'bg-rose-50/30 dark:bg-rose-950/20',
    iconName: 'Video',
  },
  general: {
    category: 'general',
    badge: 'bg-zinc-100 text-zinc-800 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700',
    dot: 'bg-zinc-400',
    border: 'border-zinc-300',
    subtleBg: 'bg-zinc-50 dark:bg-zinc-900/20',
    iconName: 'Activity',
  },
};
