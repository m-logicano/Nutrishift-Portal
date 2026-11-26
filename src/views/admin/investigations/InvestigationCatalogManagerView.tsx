'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Layers, Plus, RefreshCw, Search, Tag } from 'lucide-react';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { syncCatalogFromHmsAction } from '@/actions/investigations';
import type {
  InvestigationAlias,
  InvestigationCatalogItem,
  InvestigationCategory,
  InvestigationPanelTemplate,
} from '@/modules/investigations/domain/catalog.types';
import type { InvestigationDomain } from '@/modules/investigations/domain/investigation.enums';
import { CatalogItemFormDialog } from '@/components/admin/investigations/CatalogItemFormDialog';
import { OrderPanelFormDialog } from '@/components/admin/investigations/OrderPanelFormDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface InvestigationCatalogManagerViewProps {
  readonly locale: AdminUiLocale;
  readonly canManageGlobal: boolean;
  readonly initialCategories: readonly InvestigationCategory[];
  readonly initialItems: readonly InvestigationCatalogItem[];
  readonly initialPanels: readonly InvestigationPanelTemplate[];
  readonly initialAliases: readonly InvestigationAlias[];
}

type CatalogSectionMode = 'items' | 'panels' | 'aliases';

export function InvestigationCatalogManagerView({
  locale,
  canManageGlobal,
  initialCategories,
  initialItems,
  initialPanels,
  initialAliases,
}: InvestigationCatalogManagerViewProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const router = useRouter();

  const [section, setSection] = useState<CatalogSectionMode>('items');
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState<'all' | InvestigationDomain>('all');
  const [items, setItems] = useState<readonly InvestigationCatalogItem[]>(initialItems);
  const [panels, setPanels] = useState<readonly InvestigationPanelTemplate[]>(initialPanels);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InvestigationCatalogItem | null>(null);
  const [panelDialogOpen, setPanelDialogOpen] = useState(false);
  const [editingPanel, setEditingPanel] = useState<InvestigationPanelTemplate | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (domainFilter !== 'all' && item.domain !== domainFilter) return false;
      if (!q) return true;
      return (
        item.nameEn.toLowerCase().includes(q) ||
        item.nameAr.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.shortCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, search, domainFilter]);

  const handleHmsSync = async (): Promise<void> => {
    setSyncing(true);
    setSyncMessage(null);
    const res = await syncCatalogFromHmsAction();
    setSyncing(false);
    if (!res.success || !res.data) {
      setSyncMessage(res.error ?? copy.errors.invalidInput);
      return;
    }
    setSyncMessage(
      `${res.data.labItemsSeeded} lab + ${res.data.imagingItemsSeeded} imaging (HMS matched: ${res.data.hmsMatchedCount})`
    );
    router.refresh();
  };

  return (
    <div dir={LOCALE_CONFIG.dirByUiLocale[locale]} className="container mx-auto max-w-6xl py-6 px-4 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[#1C3B2B] flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#C59B48]" />
            {copy.catalog.pageTitle}
          </h1>
          <p className="text-xs text-slate-500">{copy.catalog.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canManageGlobal && (
            <Button variant="outline" size="sm" onClick={handleHmsSync} disabled={syncing}>
              <RefreshCw className={`w-4 h-4 me-1.5 ${syncing ? 'animate-spin' : ''}`} />
              {copy.catalog.syncFromHmsBtn}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setEditingPanel(null);
              setPanelDialogOpen(true);
            }}
          >
            <Layers className="w-4 h-4 me-1.5" />
            {copy.catalog.addPanelBtn}
          </Button>
          {canManageGlobal && (
            <Button
              size="sm"
              className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
              onClick={() => {
                setEditingItem(null);
                setItemDialogOpen(true);
              }}
            >
              <Plus className="w-4 h-4 me-1.5" />
              {copy.catalog.addTestBtn}
            </Button>
          )}
        </div>
      </header>

      {syncMessage && (
        <div className="rounded-xl border border-[#C59B48]/40 bg-[#C59B48]/10 px-4 py-2.5 text-xs text-[#1C3B2B]">
          {syncMessage}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['items', 'panels', 'aliases'] as const).map((mode) => (
            <Button
              key={mode}
              size="sm"
              variant={section === mode ? 'default' : 'outline'}
              className={section === mode ? 'bg-[#1C3B2B] text-white' : 'bg-white text-slate-700'}
              onClick={() => setSection(mode)}
            >
              {mode === 'items' && `${copy.catalog.itemsTab} (${items.length})`}
              {mode === 'panels' && `${copy.catalog.panelsTab} (${panels.length})`}
              {mode === 'aliases' && `${copy.catalog.aliasesTab} (${initialAliases.length})`}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو الكود...' : 'Search by name or code...'}
              className="ps-8 h-9 w-56 text-xs bg-white"
            />
          </div>
          {section === 'items' && (
            <select
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as 'all' | InvestigationDomain)}
              className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="all">{copy.queue.allFilter}</option>
              <option value="laboratory">{copy.domains.laboratory}</option>
              <option value="imaging">{copy.domains.imaging}</option>
              <option value="other">{copy.domains.other}</option>
            </select>
          )}
        </div>
      </div>

      {section === 'items' && (
        <Card className="border-slate-200 bg-white">
          <CardHeader className="py-3">
            <CardTitle className="text-sm text-[#1C3B2B]">{copy.catalog.itemsTab}</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isAr ? 'الفحص' : 'Test Name'}</TableHead>
                  <TableHead>{isAr ? 'النوع' : 'Domain'}</TableHead>
                  <TableHead>{isAr ? 'المعايير' : 'Analytes'}</TableHead>
                  <TableHead>{isAr ? 'ربط Marely HMS' : 'HMS Template'}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.slice(0, 120).map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-slate-900">
                        {isAr ? item.nameAr : item.nameEn}
                      </div>
                      <div className="text-slate-400">
                        {item.code} {item.shortCode ? `• ${item.shortCode}` : ''}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline">{copy.domains[item.domain]}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{item.analytes.length}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {item.erpnextTemplateName ?? '—'}
                    </TableCell>
                    <TableCell className="text-end">
                      {canManageGlobal && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingItem(item);
                            setItemDialogOpen(true);
                          }}
                        >
                          {isAr ? 'تعديل' : 'Edit'}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {section === 'panels' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {panels.map((panel) => (
            <Card key={panel.id} className="border-slate-200 bg-white">
              <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold text-[#1C3B2B]">
                    {isAr ? panel.nameAr : panel.nameEn}
                  </CardTitle>
                  <p className="text-xs text-slate-400">{panel.code}</p>
                </div>
                <Badge className="bg-[#C59B48]/15 text-[#1C3B2B] border-[#C59B48]/30" variant="outline">
                  {panel.scope === 'clinic_global'
                    ? copy.catalog.globalScopeLabel
                    : copy.catalog.personalScopeLabel}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                <p>{isAr ? panel.descriptionAr : panel.descriptionEn}</p>
                <div className="flex items-center justify-between pt-2">
                  <span>{panel.catalogItemIds.length} {isAr ? 'فحوصات' : 'tests'}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditingPanel(panel);
                      setPanelDialogOpen(true);
                    }}
                  >
                    {isAr ? 'تعديل' : 'Edit'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {section === 'aliases' && (
        <Card className="border-slate-200 bg-white">
          <CardContent className="pt-4">
            <div className="flex flex-wrap gap-2">
              {initialAliases.slice(0, 150).map((alias) => (
                <Badge key={alias.id} variant="outline" className="text-xs py-1 px-2.5 gap-1.5">
                  <Tag className="w-3 h-3 text-[#C59B48]" />
                  <span>{alias.aliasText}</span>
                  <span className="text-slate-400">({alias.locale})</span>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {itemDialogOpen && (
        <CatalogItemFormDialog
          open={itemDialogOpen}
          onOpenChange={setItemDialogOpen}
          locale={locale}
          categories={initialCategories}
          initialItem={editingItem}
          onSaved={(saved) => {
            setItems((prev) => {
              const exists = prev.some((p) => p.id === saved.id);
              return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
            });
            router.refresh();
          }}
        />
      )}

      {panelDialogOpen && (
        <OrderPanelFormDialog
          open={panelDialogOpen}
          onOpenChange={setPanelDialogOpen}
          locale={locale}
          catalogItems={items}
          initialPanel={editingPanel}
          canCreateGlobal={canManageGlobal}
          onSaved={(saved) => {
            setPanels((prev) => {
              const exists = prev.some((p) => p.id === saved.id);
              return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
            });
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
