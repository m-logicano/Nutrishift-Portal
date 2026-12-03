'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

interface NavLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string;
  activeClassName?: string;
  onClick?: () => void;
}

export function NavLink({
  href,
  children,
  className,
  activeClassName = 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-sm font-semibold',
  onClick,
}: NavLinkProps) {
  const pathname = usePathname();
  const isActive =
    pathname === href || (href !== '/admin/dashboard' && pathname.startsWith(href + '/'));

  return (
    <Link
      href={href}
      prefetch={false}
      onClick={onClick}
      className={cn(
        'px-3.5 py-2 rounded-xl text-sm font-medium transition-all duration-200 flex items-center gap-2 border',
        isActive
          ? activeClassName
          : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-200',
        className
      )}
    >
      {children}
    </Link>
  );
}
