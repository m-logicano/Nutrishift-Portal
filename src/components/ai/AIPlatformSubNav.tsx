'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Cpu, GitBranch, KeyRound } from 'lucide-react';
import { AI_CONFIG } from '@/config/ai';
import { getAiCopy, type AiCopyLocale } from '@/copy/ai';
import { cn } from '@/lib/utils';

interface AIPlatformSubNavProps {
  readonly locale: AiCopyLocale;
}

export function AIPlatformSubNav({ locale }: AIPlatformSubNavProps) {
  const pathname = usePathname();
  const copy = getAiCopy(locale);

  const items = [
    { href: AI_CONFIG.routes.accounts, label: copy.nav.accounts, Icon: KeyRound },
    { href: AI_CONFIG.routes.providers, label: copy.nav.providers, Icon: Cpu },
    { href: AI_CONFIG.routes.profiles, label: copy.nav.profiles, Icon: GitBranch },
    { href: AI_CONFIG.routes.usage, label: copy.nav.usage, Icon: BarChart3 },
  ] as const;

  return (
    <nav
      aria-label={copy.title}
      className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3"
    >
      {items.map(({ href, label, Icon }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              isActive
                ? 'bg-[#1C3B2B] text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:border-[#C59B48] hover:text-[#1C3B2B]'
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
