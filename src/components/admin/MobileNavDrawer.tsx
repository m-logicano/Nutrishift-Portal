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
  ExternalLink,
  LogOut,
  BellRing,
  Receipt,
  MessagesSquare,
  Bell,
  CreditCard,
  RotateCcw,
  Lock,
  Shield,
  ShieldCheck,
  Building2,
  UserCheck,
  Stethoscope,
  Package2,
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

              {/* Communication Center (مركز التواصل) Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  مركز التواصل
                </div>

                {/* Notifications & Alerts */}
                <div className="flex flex-col">
                  <NavLink href="/admin/notifications" onClick={() => setOpen(false)}>
                    <Bell className="w-4 h-4 text-amber-600" />
                    <span>الاشعارات و التنبيهات</span>
                  </NavLink>
                  <div className="mr-6 my-1 space-y-1 border-r border-slate-200 pr-2">
                    <Link
                      href="/admin/notifications"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • صندوق الإشعارات والوارد
                    </Link>
                    <Link
                      href="/admin/notifications/broadcast"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • استوديو إرسال الإشعارات
                    </Link>
                    <Link
                      href="/admin/notifications/sent"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • سجل الإشعارات المرسلة
                    </Link>
                    <Link
                      href="/admin/notifications/preferences"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • إعدادات القنوات والتفضيلات
                    </Link>
                  </div>
                </div>

                {/* Campaigns & Messaging */}
                <div className="flex flex-col">
                  <NavLink href="/admin/communications" onClick={() => setOpen(false)}>
                    <MessagesSquare className="w-4 h-4 text-blue-600" />
                    <span>الحملات و المراسلات</span>
                  </NavLink>
                  <div className="mr-6 my-1 space-y-1 border-r border-slate-200 pr-2">
                    <Link
                      href="/admin/communications/chat"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • المحادثات المباشرة
                    </Link>
                    <Link
                      href="/admin/communications/campaigns"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • الحملات والرسائل الجماعية
                    </Link>
                    <Link
                      href="/admin/communications/logs"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • سجل الرسائل والتسليم
                    </Link>
                    <Link
                      href="/admin/communications/providers"
                      onClick={() => setOpen(false)}
                      className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                    >
                      • بوابات ومزودي الخدمة
                    </Link>
                  </div>
                </div>
              </div>

              {/* Revenue & Treasury (مركز الإيرادات والخزينة) Direct items Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  مركز الإيرادات والخزينة
                </div>
                <NavLink href="/admin/financial/invoices" onClick={() => setOpen(false)}>
                  <Receipt className="w-4 h-4 text-purple-600" />
                  <span>سجل الفواتير</span>
                </NavLink>
                <NavLink href="/admin/financial/payments" onClick={() => setOpen(false)}>
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>سجل المقبوضات</span>
                </NavLink>
                <NavLink href="/admin/financial/refunds" onClick={() => setOpen(false)}>
                  <RotateCcw className="w-4 h-4 text-rose-600" />
                  <span>المرتجعات</span>
                </NavLink>
                <NavLink href="/admin/financial/closeout" onClick={() => setOpen(false)}>
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>تقفيل الوردية</span>
                </NavLink>
                <NavLink href="/admin/financial/insurance" onClick={() => setOpen(false)}>
                  <Shield className="w-4 h-4 text-blue-600" />
                  <span>التأمين الطبي</span>
                </NavLink>
                <NavLink href="/admin/financial/accruals" onClick={() => setOpen(false)}>
                  <UserCheck className="w-4 h-4 text-purple-600" />
                  <span>مستحقات الأطباء</span>
                </NavLink>
              </div>

              {/* Catalog (كتالوج الخدمات والباقات) Direct items Mobile */}
              <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                  كتالوج الخدمات والباقات
                </div>
                <NavLink href="/admin/catalog/services" onClick={() => setOpen(false)}>
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                  <span>الخدمات الإكلينيكية</span>
                </NavLink>
                <NavLink href="/admin/catalog/packages" onClick={() => setOpen(false)}>
                  <Package2 className="w-4 h-4 text-purple-600" />
                  <span>الباقات العلاجية</span>
                </NavLink>
                <NavLink href="/admin/catalog/practitioners" onClick={() => setOpen(false)}>
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  <span>تخصيصات الأطباء</span>
                </NavLink>
              </div>

              <NavLink href="/admin/documents" onClick={() => setOpen(false)}>
                <FileText className="w-4 h-4 text-amber-600" />
                <span>خزينة الخطط والمستندات</span>
              </NavLink>

              {staffRole === 'admin' && (
                <div className="flex flex-col gap-1 pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-bold text-slate-400 px-2 uppercase tracking-wider">
                    الإعدادات العامة والتحكم
                  </div>

                  {/* 1. Facility & Ops */}
                  <div className="flex flex-col">
                    <NavLink href="/admin/settings/general" onClick={() => setOpen(false)}>
                      <Building2 className="w-4 h-4 text-purple-600" />
                      <span>إعدادات المنشأة والتشغيل</span>
                    </NavLink>
                    <div className="mr-6 my-1 space-y-1 border-r border-slate-200 pr-2">
                      <Link
                        href="/admin/settings/general"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • الملف التعريفي والمنشأة
                      </Link>
                      <Link
                        href="/admin/settings/queue-display"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • صالة الانتظار والشاشات
                      </Link>
                      <Link
                        href="/admin/settings/booking-policies"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • سياسات وقواعد الحجز
                      </Link>
                      <Link
                        href="/admin/settings/currencies"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • العملات وأسعار الصرف
                      </Link>
                    </div>
                  </div>

                  {/* 2. Staff & Privileges */}
                  <div className="flex flex-col">
                    <NavLink href="/admin/settings/privileges" onClick={() => setOpen(false)}>
                      <ShieldCheck className="w-4 h-4 text-indigo-600" />
                      <span>إدارة الطاقم والصلاحيات</span>
                    </NavLink>
                    <div className="mr-6 my-1 space-y-1 border-r border-slate-200 pr-2">
                      <Link
                        href="/admin/settings/privileges"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • مصفوفة الأدوار والصلاحيات
                      </Link>
                      <Link
                        href="/admin/settings/staff"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • إدارة حسابات الطاقم
                      </Link>
                      <Link
                        href="/admin/staff/roster"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • جدول دوام الطاقم والورديات
                      </Link>
                      <Link
                        href="/admin/settings/holidays"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • العطلات الرسمية والإجازات
                      </Link>
                    </div>
                  </div>

                  {/* 3. Security, Integrations & System */}
                  <div className="flex flex-col">
                    <NavLink href="/admin/settings/audit" onClick={() => setOpen(false)}>
                      <Shield className="w-4 h-4 text-rose-600" />
                      <span>الأمان والتكاملات والنظام</span>
                    </NavLink>
                    <div className="mr-6 my-1 space-y-1 border-r border-slate-200 pr-2">
                      <Link
                        href="/admin/settings/audit"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • سجل العمليات والأمان
                      </Link>
                      <Link
                        href="/admin/settings/integrations"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • بوابات الربط والتكاملات
                      </Link>
                      <Link
                        href="/admin/settings/system"
                        onClick={() => setOpen(false)}
                        className="block px-2 py-1 text-xs text-slate-500 hover:text-emerald-700 hover:bg-slate-50 rounded"
                      >
                        • ملف التكوين والتشخيص
                      </Link>
                    </div>
                  </div>
                </div>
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
