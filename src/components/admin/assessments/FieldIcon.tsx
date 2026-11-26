import React from 'react';
import {
  User,
  Phone,
  Calendar,
  Briefcase,
  Building2,
  Scale,
  Ruler,
  Target,
  Activity,
  TrendingUp,
  Pill,
  ShieldAlert,
  Scissors,
  Cigarette,
  Moon,
  Brain,
  Salad,
  Beef,
  XCircle,
  Cookie,
  Clock,
  Droplets,
  Flame,
  HeartPulse,
  Dna,
  Users,
  HelpCircle,
  Utensils,
  Apple,
  AlertCircle,
  type LucideIcon,
} from 'lucide-react';

export {
  extractFieldIconsFromSchema,
  getDefaultFieldIcons,
} from '@/modules/assessments/domain/field-icons';

export const FIELD_ICON_REGISTRY: Record<string, LucideIcon> = {
  User,
  Phone,
  Calendar,
  Briefcase,
  Building2,
  Scale,
  Ruler,
  Target,
  Activity,
  TrendingUp,
  Pill,
  ShieldAlert,
  Scissors,
  Cigarette,
  Moon,
  Brain,
  Salad,
  Beef,
  XCircle,
  Cookie,
  Clock,
  Droplets,
  Flame,
  HeartPulse,
  Dna,
  Users,
  HelpCircle,
  Utensils,
  Apple,
  AlertCircle,
};

export type FieldIconName = keyof typeof FIELD_ICON_REGISTRY;

export interface FieldIconProps {
  readonly name?: string | null;
  readonly className?: string;
}

/**
 * Dynamically renders a Lucide icon by its schema-defined string key.
 * If the key is not recognized, falls back to rendering nothing (or HelpCircle if strict).
 */
export function FieldIcon({ name, className = 'w-3.5 h-3.5 text-slate-400 shrink-0' }: FieldIconProps): React.ReactElement | null {
  if (!name) return null;
  const IconComponent = FIELD_ICON_REGISTRY[name];
  if (!IconComponent) return null;
  return <IconComponent className={className} />;
}
