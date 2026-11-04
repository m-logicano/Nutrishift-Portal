'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Menu,
  X,
  LayoutDashboard,
  CalendarDays,
  Users,
  FileText,
  Sliders,
  Activity,
  ShieldCheck,
  ExternalLink,
  LogOut,
  BellRing,
  Receipt,
} from 'lucide-react';
import { NavLink } from './NavLink';
import { Badge } from '@/components/ui/badge';

interface MobileNavDrawerProps {
  staffRole: string;
  staffName: string;
}

export function MobileNavDrawer({ staffRole, staffName }: MobileNavDrawerProps) {
  const [open, setOpen] = useState(false);

  const roleLabel =
    staffRole === 'admin'
      ? 'مدير النظام (Admin)'
      : staffRole === 'receptionist'
      ? 'مكتب الاستقبال (Reception)'
      : 'أخصائي التغذية (Dietitian)';

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          aria-label="فتح القائمة الرئيسية"
          className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-200 transition"
        >
          <Menu className="w-5 h-5 text-emerald-600" />
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          dir="rtl"
          className="fixed inset-y-0 right-0 z-50 w-full max-w-xs bg-white border-l border-slate-200 p-6 flex flex-col justify-between shadow-2xl transition duration-300 ease-in-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right font-sans text-slate-900 overflow-y-auto max-h-screen"
        >
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl overflow-hidden border border-emerald-200 shadow-xs bg-emerald-50/50 flex items-center justify-center p-0.5 shrink-0">
                  <img
                    src="/logo_Nutri-General_smooth_lines.jpg"
                    alt="NutriShift"
                    className="w-full h-full object-contain rounded-lg"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.onerror = null;
                      target.src = '/assets/images/logo_Nutri-General_smooth_lines.jpg';
                    }}
                  />
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                    نيوتري شيفت
                    <Badge variant="gold" className="text-[10px] px-1.5 py-0">
                      لوحة الإدارة
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-500">Nutrishift Clinic Console</p>
                </div>
              </div>

              <Dialog.Close asChild>
                <button
                  aria-label="إغلاق القائمة"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </Dialog.Close>
            </div>

            {/* Staff info card */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="text-xs text-slate-500">المستخدم النشط:</div>
              <div className="text-sm font-bold text-slate-900">{staffName}</div>
              <div className="text-xs text-emerald-700 font-semibold">{roleLabel}</div>
            </div>

            {/* Navigation Links */}
            <nav className="flex flex-col gap-1.5">
              <NavLink href="/admin/dashboard" onClick={() => setOpen(false)}>
                <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                <span>الرئيسية والمتابعة اليومية</span>
              </NavLink>

              <NavLink href="/admin/appointments" onClick={() => setOpen(false)}>
                <CalendarDays className="w-4 h-4 text-teal-600" />
                <span>مكتب الاستقبال والحجوزات</span>
              </NavLink>

              <NavLink href="/admin/queue" onClick={() => setOpen(false)}>
                <BellRing className="w-4 h-4 text-amber-500" />
                <span>شاشة انتظار المرضى</span>
              </NavLink>

              <NavLink href="/admin/patients" onClick={() => setOpen(false)}>
                <Users className="w-4 h-4 text-emerald-600" />
                <span>سجل المرضى والملفات</span>
              </NavLink>

              <div className="flex flex-col">
                <NavLink href="/admin/financial" onClick={() => setOpen(false)}>
                  <Receipt className="w-4 h-4 text-purple-600" />
                  <span>الشؤون المالية والخزينة</span>
                </NavLink>
                <div className="mr-6 my-1 space-y-1 border-r border-slate-200 pr-2">
                  <Link
                    href="/admin/financial/invoices"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                  >
                    • سجل الفواتير والمقبوضات
                  </Link>
                  <Link
                    href="/admin/financial/payments"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                  >
                    • سجل المقبوضات
                  </Link>
                  <Link
                    href="/admin/financial/refunds"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                  >
                    • المرتجعات
                  </Link>
                  <Link
                    href="/admin/financial/closeout"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                  >
                    • تقفيل الوردية
                  </Link>
                  <Link
                    href="/admin/financial/insurance"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                  >
                    • التأمين الطبي
                  </Link>
                  <Link
                    href="/admin/financial/accruals"
                    onClick={() => setOpen(false)}
                    className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                  >
                    • مستحقات الأطباء
                  </Link>
                </div>
              </div>

              <NavLink href="/admin/documents" onClick={() => setOpen(false)}>
                <FileText className="w-4 h-4 text-amber-600" />
                <span>خزينة الخطط والمستندات</span>
              </NavLink>

              {staffRole === 'admin' && (
                <NavLink href="/admin/settings" onClick={() => setOpen(false)}>
                  <Sliders className="w-4 h-4 text-purple-600" />
                  <span>إعدادات العيادة والافتراضيات</span>
                </NavLink>
              )}

              <NavLink href="/admin/ops" onClick={() => setOpen(false)}>
                <Activity className="w-4 h-4 text-cyan-600" />
                <span>حالة الطوابير وعمليات النظام</span>
              </NavLink>
            </nav>
          </div>

          {/* Drawer Footer Actions */}
          <div className="space-y-3 pt-6 border-t border-slate-200">
            <Link
              href="/dashboard"
              onClick={() => setOpen(false)}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <span>الذهاب لبوابة المشتركين (Patient Portal)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/api/auth/signout"
              className="w-full py-2.5 px-3 rounded-xl bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
