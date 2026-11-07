'use client';

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  FileText,
  Sliders,
  Activity,
  LogOut,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  BellRing,
  Receipt,
  Package2,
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
  GitFork,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

export interface AdminSidebarProps {
  staffRole?: string;
  staffName?: string;
  staffEmail?: string;
}

interface NavSubItem {
  href: string;
  label: string;
}

interface NavItem {
  id?: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  badge?: string;
  adminOnly?: boolean;
  subItems?: NavSubItem[];
}

interface NavGroup {
  id: string;
  title: string;
  accentColor: string;
  items: NavItem[];
}

const SIDEBAR_STORAGE_KEY = 'nutrishift_admin_sidebar_collapsed';

const subscribeSidebar = (callback: () => void) => {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener('sidebar-collapse-toggle', callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('sidebar-collapse-toggle', callback);
  };
};

const getSidebarSnapshot = () => {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
};

const getSidebarServerSnapshot = () => false;

export function AdminSidebar({
  staffRole = 'admin',
  staffName,
  staffEmail,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const isCollapsed = useSyncExternalStore(subscribeSidebar, getSidebarSnapshot, getSidebarServerSnapshot);

  const toggleCollapse = () => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(!isCollapsed));
      window.dispatchEvent(new Event('sidebar-collapse-toggle'));
    } catch {
      // Ignore localStorage error
    }
  };

  const roleLabel =
    staffRole === 'admin'
      ? 'مدير النظام'
      : staffRole === 'receptionist'
      ? 'مكتب الاستقبال'
      : staffRole === 'dietitian'
      ? 'أخصائي التغذية'
      : 'طاقم العيادة';

  const navGroups: NavGroup[] = [
    {
      id: 'daily-ops',
      title: 'العمليات والمتابعة اليومية',
      accentColor: 'bg-emerald-500',
      items: [
        {
          href: '/admin/dashboard',
          label: 'لوحة التحكم والمؤشرات',
          icon: LayoutDashboard,
          color: 'text-emerald-600',
        },
        {
          href: '/admin/appointments',
          label: 'مكتب الاستقبال والحجوزات',
          icon: CalendarDays,
          color: 'text-teal-600',
        },
        {
          href: '/admin/queue',
          label: 'شاشة انتظار المرضى',
          icon: BellRing,
          color: 'text-amber-600',
          badge: 'مباشر',
        },
        {
          href: '/admin/patients',
          label: 'سجل المرضى والمشتركين',
          icon: Users,
          color: 'text-emerald-700',
        },
      ],
    },
    {
      id: 'communications-hub',
      title: 'مركز التواصل',
      accentColor: 'bg-blue-500',
      items: [
        {
          id: 'notifications-hub',
          href: '/admin/notifications',
          label: 'الاشعارات و التنبيهات',
          icon: Bell,
          color: 'text-amber-600',
          subItems: [
            { href: '/admin/notifications', label: 'صندوق الإشعارات والوارد' },
            { href: '/admin/notifications/broadcast', label: 'استوديو إرسال الإشعارات' },
            { href: '/admin/notifications/sent', label: 'سجل الإشعارات المرسلة' },
            { href: '/admin/notifications/preferences', label: 'إعدادات القنوات والتفضيلات' },
          ],
        },
        {
          href: '/admin/communications',
          label: 'الحملات و المراسلات',
          icon: MessagesSquare,
          color: 'text-blue-600',
          subItems: [
            { href: '/admin/communications/chat', label: 'المحادثات المباشرة' },
            { href: '/admin/communications/campaigns', label: 'الحملات والرسائل الجماعية' },
            { href: '/admin/communications/logs', label: 'سجل الرسائل والتسليم' },
            { href: '/admin/communications/providers', label: 'بوابات ومزودي الخدمة' },
          ],
        },
        {
          id: 'workflows-center',
          href: '/admin/workflows',
          label: 'مسارات العمل والأتمتة',
          icon: GitFork,
          color: 'text-purple-600',
        },
      ],
    },
    {
      id: 'financial-hub',
      title: 'مركز الإيرادات والخزينة',
      accentColor: 'bg-emerald-600',
      items: [
        {
          href: '/admin/financial/invoices',
          label: 'سجل الفواتير',
          icon: Receipt,
          color: 'text-purple-600',
        },
        {
          href: '/admin/financial/payments',
          label: 'سجل المقبوضات',
          icon: CreditCard,
          color: 'text-emerald-600',
        },
        {
          href: '/admin/financial/refunds',
          label: 'المرتجعات',
          icon: RotateCcw,
          color: 'text-rose-600',
        },
        {
          href: '/admin/financial/closeout',
          label: 'تقفيل الوردية',
          icon: Lock,
          color: 'text-amber-600',
        },
        {
          href: '/admin/financial/insurance',
          label: 'التأمين الطبي',
          icon: Shield,
          color: 'text-blue-600',
        },
        {
          href: '/admin/financial/accruals',
          label: 'مستحقات الأطباء',
          icon: UserCheck,
          color: 'text-purple-600',
        },
      ],
    },
    {
      id: 'catalog-hub',
      title: 'كتالوج الخدمات والباقات',
      accentColor: 'bg-purple-500',
      items: [
        {
          href: '/admin/catalog/services',
          label: 'الخدمات الإكلينيكية',
          icon: Stethoscope,
          color: 'text-teal-600',
        },
        {
          href: '/admin/catalog/packages',
          label: 'الباقات العلاجية',
          icon: Package2,
          color: 'text-purple-600',
        },
        {
          href: '/admin/catalog/practitioners',
          label: 'تخصيصات الأطباء',
          icon: Sliders,
          color: 'text-indigo-600',
        },
      ],
    },
    {
      id: 'clinical-vault',
      title: 'الخطط والمستندات الطبية',
      accentColor: 'bg-amber-500',
      items: [
        {
          href: '/admin/documents',
          label: 'خزينة الخطط والمستندات',
          icon: FileText,
          color: 'text-amber-600',
        },
      ],
    },
    {
      id: 'system-config',
      title: 'الإعدادات العامة والتحكم',
      accentColor: 'bg-purple-500',
      items: [
        ...(staffRole === 'admin'
          ? [
              {
                id: 'settings-facility',
                href: '/admin/settings/general',
                label: 'إعدادات المنشأة والتشغيل',
                icon: Building2,
                color: 'text-purple-600',
                adminOnly: true,
                badge: 'مدير',
                subItems: [
                  { href: '/admin/settings/general', label: 'الملف التعريفي والمنشأة' },
                  { href: '/admin/settings/queue-display', label: 'صالة الانتظار والشاشات' },
                  { href: '/admin/settings/booking-policies', label: 'سياسات وقواعد الحجز' },
                  { href: '/admin/settings/currencies', label: 'العملات وأسعار الصرف' },
                ],
              },
              {
                id: 'settings-staff',
                href: '/admin/settings/privileges',
                label: 'إدارة الطاقم والصلاحيات',
                icon: ShieldCheck,
                color: 'text-indigo-600',
                adminOnly: true,
                subItems: [
                  { href: '/admin/settings/privileges', label: 'مصفوفة الأدوار والصلاحيات' },
                  { href: '/admin/settings/staff', label: 'إدارة حسابات الطاقم' },
                  { href: '/admin/staff/roster', label: 'جدول دوام الطاقم والورديات' },
                  { href: '/admin/settings/holidays', label: 'العطلات الرسمية والإجازات' },
                ],
              },
              {
                id: 'settings-security',
                href: '/admin/settings/audit',
                label: 'الأمان والتكاملات والنظام',
                icon: Shield,
                color: 'text-rose-600',
                adminOnly: true,
                subItems: [
                  { href: '/admin/settings/audit', label: 'سجل العمليات والأمان' },
                  { href: '/admin/settings/integrations', label: 'بوابات الربط والتكاملات' },
                  { href: '/admin/settings/system', label: 'ملف التكوين والتشخيص' },
                ],
              },
            ]
          : []),
        {
          href: '/admin/ops',
          label: 'حالة العمليات والخوادم',
          icon: Activity,
          color: 'text-cyan-600',
          badge: 'نشط',
        },
      ],
    },
  ];

  const userDisplayName = staffName || staffEmail || 'عضو الطاقم';
  const initial = userDisplayName.trim().charAt(0).toUpperCase();

  return (
    <aside
      className="admin-sidebar bg-white border-l border-slate-200/90 h-screen sticky top-0 flex flex-col justify-between transition-all duration-300 z-40 select-none shadow-xs shrink-0"
      style={{
        width: isCollapsed ? '72px' : '260px',
        minWidth: isCollapsed ? '72px' : '260px',
        maxWidth: isCollapsed ? '72px' : '260px',
      }}
      aria-label="القائمة الجانبية للإدارة"
      dir="rtl"
    >
      {/* 1. Header / Clinical Brand Card */}
      <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-gradient-to-b from-slate-50/50 to-white">
        {!isCollapsed ? (
          <Link
            href="/admin/dashboard"
            className="flex items-center gap-3 overflow-hidden group py-1"
            title="نيوتري شيفت - المنظومة الطبية"
          >
            <div className="relative w-11 h-11 rounded-2xl overflow-hidden border border-emerald-200 shadow-sm bg-white flex items-center justify-center p-1 group-hover:border-emerald-500 transition-colors shrink-0">
              <img
                src="/logo_Nutri-General_smooth_lines.jpg"
                alt="NutriShift"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.onerror = null;
                  target.src = '/assets/images/logo_Nutri-General_smooth_lines.jpg';
                }}
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="font-bold text-sm tracking-tight text-slate-900 flex items-center gap-1.5 truncate">
                <span>نيوتري شيفت</span>
                <Badge variant="gold" className="text-[10px] px-1.5 py-0 font-bold shadow-2xs">
                  إدارة
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500 truncate font-medium">المنظومة الإكلينيكية المتكاملة</p>
            </div>
          </Link>
        ) : (
          <div className="w-full flex justify-center py-1">
            <Link
              href="/admin/dashboard"
              className="relative w-11 h-11 rounded-2xl overflow-hidden border border-emerald-200 shadow-sm bg-white flex items-center justify-center p-1 hover:border-emerald-500 transition-colors"
              title="نيوتري شيفت - لوحة الإدارة"
            >
              <img
                src="/logo_Nutri-General_smooth_lines.jpg"
                alt="NutriShift"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.onerror = null;
                  target.src = '/assets/images/logo_Nutri-General_smooth_lines.jpg';
                }}
              />
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </Link>
          </div>
        )}

        <button
          type="button"
          onClick={toggleCollapse}
          className={`p-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 transition shadow-2xs shrink-0 ${
            isCollapsed ? 'hidden' : 'block'
          }`}
          title="تصغير القائمة"
          aria-label="تصغير القائمة الجانبية"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Expand trigger when collapsed */}
      {isCollapsed && (
        <div className="flex justify-center py-2 border-b border-slate-100">
          <button
            type="button"
            onClick={toggleCollapse}
            className="p-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-100 text-slate-400 hover:text-slate-800 transition shadow-2xs"
            title="توسيع القائمة"
            aria-label="توسيع القائمة الجانبية"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Middle Navigation Section with Grouped Cards */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.id} className="space-y-1.5">
            {!isCollapsed ? (
              <div className="flex items-center gap-2 px-2.5 pt-1.5 pb-2">
                <span className={`w-1.5 h-1.5 rounded-full ${group.accentColor}`} />
                <h3 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {group.title}
                </h3>
              </div>
            ) : (
              <div className="w-8 mx-auto border-t border-slate-200/60 my-2" />
            )}

            <div className="space-y-1.5">
              {group.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/admin/dashboard' && pathname.startsWith(item.href + '/')) ||
                  (item.href === '/admin/settings/general' && pathname === '/admin/settings') ||
                  Boolean(item.subItems?.some((sub) => pathname === sub.href || pathname.startsWith(sub.href + '/')));
                const IconComponent = item.icon;

                return (
                  <React.Fragment key={item.href}>
                    <Link
                      href={item.href}
                      title={isCollapsed ? item.label : undefined}
                      aria-label={item.label}
                      className={`flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all group relative ${
                        isActive
                          ? 'bg-gradient-to-l from-emerald-500/10 via-emerald-500/5 to-transparent text-emerald-950 font-bold shadow-2xs border-r-[3px] border-emerald-600'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                      } ${isCollapsed ? 'justify-center px-0' : ''}`}
                    >
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          isActive
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-slate-100/90 group-hover:bg-emerald-50 group-hover:text-emerald-700 text-slate-500'
                        }`}
                      >
                        <IconComponent
                          className={`w-3.5 h-3.5 transition-transform group-hover:scale-110 ${
                            isActive ? 'text-white' : item.color
                          }`}
                        />
                      </div>

                      {!isCollapsed && (
                        <span className="truncate flex-1 text-right">{item.label}</span>
                      )}

                      {!isCollapsed && item.badge && (
                        <Badge
                          variant={item.badge === 'مدير' ? 'gold' : 'default'}
                          className={cn(
                            'text-[10px] px-2 py-0.5 font-bold shrink-0 mr-auto',
                            item.badge === 'مباشر' && 'bg-amber-100 text-amber-800 border-amber-300'
                          )}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </Link>

                    {!isCollapsed && isActive && item.subItems && (
                      <div className="mr-8 ml-2 my-1 space-y-1 border-r border-slate-200 pr-2">
                        {item.subItems.map((sub) => {
                          const isSubActive = pathname === sub.href;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              className={cn(
                                'block px-2.5 py-1 text-[11px] font-medium rounded-lg transition',
                                isSubActive
                                  ? 'text-purple-700 bg-purple-50/80 font-bold border-r-2 border-purple-600 -mr-[9px] pr-2'
                                  : 'text-slate-500 hover:text-emerald-700 hover:bg-slate-100/60'
                              )}
                            >
                              {sub.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* 3. Bottom Footer / Styled Staff Card & Actions */}
      <div className="p-3 border-t border-slate-200/90 bg-gradient-to-b from-slate-50/80 to-slate-100/90">
        {!isCollapsed ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-amber-500 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  {initial}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs font-bold text-slate-900 truncate">
                  {userDisplayName}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold truncate flex items-center gap-1">
                  <span>●</span>
                  {roleLabel}
                </span>
              </div>
            </div>

            <Separator className="bg-slate-100" />

            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="flex-1 text-[11px] px-2.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200/90 shadow-2xs transition flex items-center justify-center gap-1.5 font-semibold truncate"
                title="الانتقال إلى بوابة المريض"
              >
                <span>بوابة المريض</span>
                <ExternalLink className="w-3 h-3 text-slate-400 group-hover:text-emerald-600" />
              </Link>
              <Link
                href="/api/auth/signout"
                className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition shrink-0"
                title="تسجيل الخروج"
                aria-label="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2.5 py-1">
            <div className="relative">
              <div
                className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-amber-500 text-white flex items-center justify-center font-bold text-xs shadow-xs"
                title={`${userDisplayName} (${roleLabel})`}
              >
                {initial}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full" />
            </div>
            <Link
              href="/dashboard"
              className="p-2 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition border border-transparent hover:border-emerald-200"
              title="بوابة المريض"
              aria-label="بوابة المريض"
            >
              <ExternalLink className="w-4 h-4" />
            </Link>
            <Link
              href="/api/auth/signout"
              className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition border border-transparent hover:border-red-200"
              title="تسجيل الخروج"
              aria-label="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </aside>
  );
}
