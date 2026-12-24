import React from 'react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { NavLink } from '@/components/admin/NavLink';
import { Package2, Stethoscope, Layers, UserCog, Percent } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface CatalogLayoutProps {
  children: React.ReactNode;
}

export default async function CatalogLayout({ children }: CatalogLayoutProps) {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-700 shadow-sm border border-purple-200">
              <Package2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                  كتالوج الخدمات والباقات العلاجية
                </h1>
                <Badge variant="gold" className="text-[11px] px-2 py-0.5">
                  Dynamic Catalog
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                إدارة الخدمات الإكلينيكية، تصميم الباقات المجمعة، وتخصيص أسعار ومدة الكشف حسب تفضيلات الأطباء.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        <NavLink
          href="/admin/catalog/services"
          activeClassName="bg-purple-50 text-purple-900 border-purple-300 font-bold shadow-sm"
        >
          <Stethoscope className="w-4 h-4 text-purple-600" />
          <span>الخدمات الإكلينيكية والمساعدة</span>
        </NavLink>

        <NavLink
          href="/admin/catalog/packages"
          activeClassName="bg-purple-50 text-purple-900 border-purple-300 font-bold shadow-sm"
        >
          <Layers className="w-4 h-4 text-purple-600" />
          <span>الباقات العلاجية المجمعة</span>
        </NavLink>

        <NavLink
          href="/admin/catalog/practitioners"
          activeClassName="bg-purple-50 text-purple-900 border-purple-300 font-bold shadow-sm"
        >
          <UserCog className="w-4 h-4 text-purple-600" />
          <span>تفضيلات وتخصيصات الأطباء</span>
        </NavLink>

        <NavLink
          href="/admin/catalog/discounts"
          activeClassName="bg-emerald-50 text-[#1C3B2B] border-[#1C3B2B]/30 font-bold shadow-sm"
        >
          <Percent className="w-4 h-4 text-[#C59B48]" />
          <span>الخصومات والعروض المؤقتة</span>
        </NavLink>
      </div>

      {/* Route Content */}
      <div>{children}</div>
    </div>
  );
}
