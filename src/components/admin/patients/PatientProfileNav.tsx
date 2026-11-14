'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, CalendarDays, FileText, History, Receipt, Scale } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { diagnosticsCopyAr } from '@/copy/diagnostics.ar';

export interface PatientProfileNavProps {
  readonly patientId: string;
}

interface PatientNavItem {
  readonly key: string;
  readonly href: string;
  readonly label: string;
  readonly icon: React.ReactElement;
}

/**
 * App Router navigation bar linking nested patient profile domain views.
 */
export function PatientProfileNav({ patientId }: PatientProfileNavProps): React.ReactElement {
  const pathname = usePathname();

  const navItems: PatientNavItem[] = [
    {
      key: 'overview',
      href: DIAGNOSTICS_CONFIG.routes.patientBase(patientId),
      label: diagnosticsCopyAr.patientTabs.overview,
      icon: <CalendarDays className="w-4 h-4 text-emerald-600" />,
    },
    {
      key: 'documents',
      href: DIAGNOSTICS_CONFIG.routes.patientDocuments(patientId),
      label: diagnosticsCopyAr.patientTabs.documents,
      icon: <FileText className="w-4 h-4 text-amber-600" />,
    },
    {
      key: 'assessments',
      href: DIAGNOSTICS_CONFIG.routes.patientAssessments(patientId),
      label: diagnosticsCopyAr.patientTabs.assessments,
      icon: <FileText className="w-4 h-4 text-indigo-600" />,
    },
    {
      key: 'vitals',
      href: DIAGNOSTICS_CONFIG.routes.patientVitals(patientId),
      label: diagnosticsCopyAr.patientTabs.vitals,
      icon: <Activity className="w-4 h-4 text-teal-600" />,
    },
    {
      key: 'inbody',
      href: DIAGNOSTICS_CONFIG.routes.patientInBody(patientId),
      label: diagnosticsCopyAr.patientTabs.inbody,
      icon: <Scale className="w-4 h-4 text-emerald-700" />,
    },
    {
      key: 'invoices',
      href: DIAGNOSTICS_CONFIG.routes.patientInvoices(patientId),
      label: diagnosticsCopyAr.patientTabs.invoices,
      icon: <Receipt className="w-4 h-4 text-purple-600" />,
    },
    {
      key: 'audit',
      href: DIAGNOSTICS_CONFIG.routes.patientAudit(patientId),
      label: diagnosticsCopyAr.patientTabs.audit,
      icon: <History className="w-4 h-4 text-cyan-600" />,
    },
  ];

  return (
    <nav
      aria-label="Patient profile sections"
      dir="rtl"
      className="w-full flex items-center justify-start p-1.5 bg-slate-100 border border-slate-200/80 rounded-2xl overflow-x-auto shadow-inner gap-1.5"
    >
      {navItems.map((item) => {
        const isActive = pathname === item.href;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition shrink-0 ${
              isActive
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
