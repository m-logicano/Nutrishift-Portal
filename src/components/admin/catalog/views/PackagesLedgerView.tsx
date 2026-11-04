'use client';

import React, { useState } from 'react';
import {
  Plus,
  Search,
  Calendar,
  Edit2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { CatalogService, CompositePackage } from '@/modules/catalog/domain/catalog.types';
import { PackageBuilderModal } from '../PackageBuilderModal';

interface Props {
  initialPackages: Record<string, CompositePackage>;
  availableServices: CatalogService[];
}

export function PackagesLedgerView({ initialPackages, availableServices }: Props) {
  const [packagesMap, setPackagesMap] = useState<Record<string, CompositePackage>>(initialPackages);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<CompositePackage | null>(null);

  const packageList = Object.values(packagesMap);

  const filteredPackages = packageList.filter((pkg) => {
    return (
      pkg.package_name.toLowerCase().includes(search.toLowerCase()) ||
      pkg.id.toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleSaved = (saved: CompositePackage) => {
    setPackagesMap((prev) => ({
      ...prev,
      [saved.id]: saved,
    }));
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="البحث باسم الباقة أو الكود..."
            className="pr-9 text-xs h-9"
          />
        </div>

        <Button
          size="sm"
          onClick={() => {
            setSelectedPackage(null);
            setModalOpen(true);
          }}
          className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إنشاء باقة علاجية مجمعة</span>
        </Button>
      </div>

      {/* Packages Grid */}
      {filteredPackages.length === 0 ? (
        <Card className="border-slate-200 shadow-xs p-10 text-center text-slate-400">
          لا توجد باقات علاجية مسجلة حالياً. انقر على &quot;إنشاء باقة علاجية مجمعة&quot; لتصميم أول باقة.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPackages.map((pkg) => {
            const totalSessions = pkg.items.reduce((sum, it) => sum + it.quantity, 0);

            return (
              <Card
                key={pkg.id}
                className="border-slate-200 shadow-xs hover:border-purple-300 transition-all flex flex-col justify-between"
              >
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="outline" className="font-mono text-[10px] text-purple-700 bg-purple-50 border-purple-200">
                        {pkg.id}
                      </Badge>
                      <CardTitle className="text-base font-bold text-slate-900 mt-1">
                        {pkg.package_name}
                      </CardTitle>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedPackage(pkg);
                        setModalOpen(true);
                      }}
                      className="h-8 w-8 p-0 text-slate-400 hover:text-purple-600 hover:bg-purple-50"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  {pkg.description && (
                    <CardDescription className="text-xs text-slate-500 line-clamp-2 mt-1">
                      {pkg.description}
                    </CardDescription>
                  )}
                </CardHeader>

                <CardContent className="pt-3 space-y-3 flex-1 flex flex-col justify-between">
                  {/* Included Services Chips */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center justify-between">
                      <span>الجلسات المشمولة ({totalSessions} جلسة):</span>
                      <span className="flex items-center gap-1 text-slate-400">
                        <Calendar className="w-3 h-3" />
                        <span>{pkg.validity_days} يوم</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {pkg.items.map((it) => (
                        <span
                          key={it.service_id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] text-slate-700 font-medium"
                        >
                          <span>{it.service_name}</span>
                          <span className="font-bold text-purple-700 bg-white px-1 rounded-sm border border-slate-200">
                            ×{it.quantity}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Pricing Footer */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      {pkg.pricing_mode === 'discount_percentage' && pkg.discount_percentage ? (
                        <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[10px]">
                          خصم {pkg.discount_percentage}%
                        </Badge>
                      ) : (
                        <span className="text-[11px] text-slate-400">سعر موحد</span>
                      )}
                    </div>

                    <div className="text-left" dir="ltr">
                      <span className="text-base font-extrabold text-slate-900">
                        {pkg.package_rate_egp.toLocaleString()} EGP
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <PackageBuilderModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        availableServices={availableServices}
        packageToEdit={selectedPackage}
        onSaved={handleSaved}
      />
    </div>
  );
}
