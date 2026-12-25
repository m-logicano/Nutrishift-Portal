'use client';

import React, { useState } from 'react';
import { FolderTree, Pencil, Plus, Power } from 'lucide-react';
import { toggleResourceCategoryAction } from '@/actions/resources';
import { ResourceCategoryDialog } from '@/components/admin/resources/ResourceCategoryDialog';
import { Button } from '@/components/ui/button';
import { RESOURCE_CONFIG } from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type { ResourceCategoryDTO } from '@/modules/resources/domain/resource.types';

export interface ResourceCategoriesViewProps {
  readonly initialCategories: readonly ResourceCategoryDTO[];
  readonly canManage: boolean;
  readonly locale?: 'ar' | 'en';
}

export function ResourceCategoriesView({
  initialCategories,
  canManage,
  locale = 'ar',
}: ResourceCategoriesViewProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const [categories, setCategories] = useState<readonly ResourceCategoryDTO[]>(initialCategories);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ResourceCategoryDTO | null>(null);

  const handleToggle = async (cat: ResourceCategoryDTO): Promise<void> => {
    const res = await toggleResourceCategoryAction(cat.id, !cat.isActive);
    if (res.ok) {
      setCategories((prev) => prev.map((c) => (c.id === res.data.id ? res.data : c)));
    }
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            className="bg-[#1C3B2B] text-white hover:bg-[#12251B] text-xs font-bold"
          >
            <Plus className="h-4 w-4 me-1.5 text-[#E7C67A]" />
            {copy.categories.newBtn}
          </Button>
        </div>
      )}

      {categories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
          {copy.categories.emptyTitle}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`rounded-lg border p-2 ${RESOURCE_CONFIG.toneStyles[cat.colorTone]}`}>
                      <FolderTree className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-extrabold text-slate-900">
                        {locale === 'en' ? cat.nameEn : cat.nameAr}
                      </h3>
                      <code className="text-[10px] text-slate-500">{cat.slug}</code>
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      cat.isActive
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {cat.isActive ? copy.categories.active : copy.categories.inactive}
                  </span>
                </div>
                {(cat.descriptionAr || cat.descriptionEn) && (
                  <p className="text-xs text-slate-600">
                    {locale === 'en' ? cat.descriptionEn || cat.descriptionAr : cat.descriptionAr || cat.descriptionEn}
                  </p>
                )}
              </div>

              {canManage && (
                <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(cat);
                      setDialogOpen(true);
                    }}
                    className="h-7 px-2 text-[11px] font-bold"
                  >
                    <Pencil className="h-3 w-3 me-1" />
                    {copy.library.editBtn}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleToggle(cat)}
                    className="h-7 px-2 text-[11px] font-bold"
                  >
                    <Power className="h-3 w-3 me-1" />
                    {cat.isActive ? copy.categories.disableBtn : copy.categories.enableBtn}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ResourceCategoryDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={(saved) =>
          setCategories((prev) =>
            prev.some((c) => c.id === saved.id)
              ? prev.map((c) => (c.id === saved.id ? saved : c))
              : [...prev, saved]
          )
        }
        existing={editing}
        locale={locale}
      />
    </div>
  );
}
