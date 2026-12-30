'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  History,
  Loader2,
  Lock,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  resetSystemTemplateAction,
  restoreMessageTemplateRevisionAction,
  saveMessageTemplateAction,
} from '@/actions/message-templates';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MESSAGE_TEMPLATES_CONFIG,
  TEMPLATE_DIRECTIONS,
  TEMPLATE_OWNER_MODULES,
  type TemplateDirection,
  type TemplateOwnerModule,
} from '@/config/message-templates';
import { TEMPLATE_CHANNELS, type PatientCommunicationChannel } from '@/config/resources';
import { getMessageTemplatesCopy } from '@/copy/message-templates';
import { extractTemplatePlaceholders } from '@/lib/templates/interpolate';
import { channelFormatterRegistry } from '@/modules/communications/domain/templates/channel-formatters';
import { getSystemTemplateContract } from '@/modules/communications/domain/templates/system-template-contracts';
import { calculateSmsMetrics } from '@/modules/communications/domain/templates/template-validator';
import type {
  MessageTemplateDTO,
  TemplateChannelOverrideDTO,
  TemplateRevisionDTO,
  TemplateUsageSummaryDTO,
} from '@/modules/communications/domain/templates/message-template.types';

export interface MessageTemplateStudioViewProps {
  readonly existingTemplate: MessageTemplateDTO | null;
  readonly initialRevisions: readonly TemplateRevisionDTO[];
  readonly initialUsage: TemplateUsageSummaryDTO | null;
  readonly canManage: boolean;
  readonly locale?: 'ar' | 'en';
}

export function MessageTemplateStudioView({
  existingTemplate,
  initialRevisions,
  initialUsage,
  canManage,
  locale = 'ar',
}: MessageTemplateStudioViewProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = getMessageTemplatesCopy(locale);
  const router = useRouter();
  const bodyArRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyEnRef = useRef<HTMLTextAreaElement | null>(null);
  const [activeEditor, setActiveEditor] = useState<'ar' | 'en'>(isEn ? 'en' : 'ar');

  const contract = getSystemTemplateContract(existingTemplate?.templateKey);
  const isSystem = Boolean(existingTemplate?.isSystem);

  const [titleAr, setTitleAr] = useState(existingTemplate?.titleAr ?? '');
  const [titleEn, setTitleEn] = useState(existingTemplate?.titleEn ?? '');
  const [slug, setSlug] = useState(existingTemplate?.slug ?? '');
  const [ownerModule, setOwnerModule] = useState<TemplateOwnerModule>(
    existingTemplate?.ownerModule ?? 'communications'
  );
  const [direction, setDirection] = useState<TemplateDirection>(
    existingTemplate?.direction ?? 'outbound_clinic_to_patient'
  );
  const [supportedChannels, setSupportedChannels] = useState<PatientCommunicationChannel[]>(
    existingTemplate?.supportedChannels ?? ['whatsapp', 'email', 'in_app']
  );
  const [subjectAr, setSubjectAr] = useState(existingTemplate?.subjectAr ?? '');
  const [subjectEn, setSubjectEn] = useState(existingTemplate?.subjectEn ?? '');
  const [bodyAr, setBodyAr] = useState(existingTemplate?.bodyAr ?? '');
  const [bodyEn, setBodyEn] = useState(existingTemplate?.bodyEn ?? '');
  const [metaTemplateName, setMetaTemplateName] = useState(existingTemplate?.metaTemplateName ?? '');
  const [metaLangAr, setMetaLangAr] = useState(existingTemplate?.metaLanguageMap?.ar ?? 'ar');
  const [metaLangEn, setMetaLangEn] = useState(existingTemplate?.metaLanguageMap?.en ?? 'en');
  const [metaVarOrderText, setMetaVarOrderText] = useState(
    (existingTemplate?.metaVariableOrder ?? []).join(', ')
  );
  const [overrides, setOverrides] = useState<TemplateChannelOverrideDTO[]>(
    existingTemplate?.channelOverrides ?? []
  );
  const [changeReason, setChangeReason] = useState('');
  const [version, setVersion] = useState(existingTemplate?.version ?? 1);
  const [revisions, setRevisions] = useState<readonly TemplateRevisionDTO[]>(initialRevisions);

  const [previewChannel, setPreviewChannel] = useState<PatientCommunicationChannel>(
    existingTemplate?.supportedChannels[0] ?? 'whatsapp'
  );
  const [previewLocale, setPreviewLocale] = useState<'ar' | 'en'>(locale);

  const declaredVars = useMemo(() => {
    if (contract) return contract.variables;
    const keys = Array.from(
      new Set([
        ...(existingTemplate?.variablesHint ?? []),
        ...(existingTemplate?.requiredVariables ?? []),
        'patientName',
        'salutation',
      ])
    );
    return keys.map((key) => ({
      key,
      required: (existingTemplate?.requiredVariables ?? []).includes(key),
      scalarKind: 'text' as const,
      redactInAudit: false,
      labelAr: key,
      labelEn: key,
      sampleValueAr: `قيمة ${key}`,
      sampleValueEn: `Sample ${key}`,
    }));
  }, [contract, existingTemplate]);

  const [sampleVars, setSampleVars] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const v of declaredVars) {
      init[v.key] = isEn ? v.sampleValueEn : v.sampleValueAr;
    }
    return init;
  });

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const presentAr = useMemo(() => new Set(extractTemplatePlaceholders(bodyAr)), [bodyAr]);
  const presentEn = useMemo(() => new Set(extractTemplatePlaceholders(bodyEn)), [bodyEn]);
  const smsMetrics = useMemo(
    () => calculateSmsMetrics(previewLocale === 'en' ? bodyEn : bodyAr),
    [bodyAr, bodyEn, previewLocale]
  );

  const livePreview = useMemo(() => {
    const activeOverride =
      overrides.find((o) => o.channel === previewChannel && o.isActive) ?? null;
    const formatter = channelFormatterRegistry.get(previewChannel);
    const metaOrder = metaVarOrderText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return formatter.format({
      template: {
        subjectAr: subjectAr || null,
        subjectEn: subjectEn || null,
        bodyAr,
        bodyEn,
        metaTemplateName: metaTemplateName || null,
        metaLanguageMap: { ar: metaLangAr || 'ar', en: metaLangEn || 'en' },
        metaVariableOrder: metaOrder.length > 0 ? metaOrder : null,
      },
      override: activeOverride,
      locale: previewLocale,
      variables: sampleVars,
      redactedKeys: new Set<string>(),
    });
  }, [
    overrides,
    previewChannel,
    previewLocale,
    subjectAr,
    subjectEn,
    bodyAr,
    bodyEn,
    metaTemplateName,
    metaLangAr,
    metaLangEn,
    metaVarOrderText,
    sampleVars,
  ]);

  const toggleChannel = (ch: PatientCommunicationChannel): void => {
    setSupportedChannels((prev) =>
      prev.includes(ch) ? (prev.length > 1 ? prev.filter((c) => c !== ch) : prev) : [...prev, ch]
    );
  };

  const insertVariable = (varKey: string): void => {
    const token = `{{${varKey}}}`;
    const ref = activeEditor === 'en' ? bodyEnRef.current : bodyArRef.current;
    const setter = activeEditor === 'en' ? setBodyEn : setBodyAr;
    const current = activeEditor === 'en' ? bodyEn : bodyAr;

    if (ref && typeof ref.selectionStart === 'number') {
      const start = ref.selectionStart;
      const end = ref.selectionEnd ?? start;
      const next = `${current.slice(0, start)}${token}${current.slice(end)}`;
      setter(next);
      return;
    }
    setter(`${current}${token}`);
  };

  const updateOverride = (
    channel: PatientCommunicationChannel,
    patch: Partial<TemplateChannelOverrideDTO>
  ): void => {
    setOverrides((prev) => {
      const existing = prev.find((o) => o.channel === channel);
      if (existing) {
        return prev.map((o) => (o.channel === channel ? { ...o, ...patch } : o));
      }
      return [
        ...prev,
        {
          channel,
          formatMode: channel === 'email' ? 'plain_text' : 'plain_text',
          isActive: true,
          subjectAr: null,
          subjectEn: null,
          bodyAr: null,
          bodyEn: null,
          ...patch,
        },
      ];
    });
  };

  const reloadRevisions = async (templateId: string): Promise<void> => {
    const res = await fetch(MESSAGE_TEMPLATES_CONFIG.api.revisions(templateId));
    if (res.ok) {
      const data = (await res.json()) as { revisions?: TemplateRevisionDTO[] };
      if (Array.isArray(data.revisions)) setRevisions(data.revisions);
    }
  };

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setFeedback(null);

    const metaOrder = metaVarOrderText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await saveMessageTemplateAction({
      id: existingTemplate?.id,
      expectedVersion: existingTemplate ? version : undefined,
      slug,
      templateKey: existingTemplate?.templateKey ?? null,
      ownerModule,
      direction,
      titleAr,
      titleEn,
      supportedChannels,
      subjectAr: subjectAr || null,
      subjectEn: subjectEn || null,
      bodyAr,
      bodyEn,
      metaTemplateName: metaTemplateName || null,
      metaLanguageMap:
        metaTemplateName.trim().length > 0
          ? { ar: metaLangAr || 'ar', en: metaLangEn || 'en' }
          : null,
      metaVariableOrder: metaOrder.length > 0 ? metaOrder : null,
      defaultResourceRef: existingTemplate?.defaultResourceRef ?? null,
      variablesHint: declaredVars.map((v) => v.key),
      requiredVariables: declaredVars.filter((v) => v.required).map((v) => v.key),
      channelOverrides: overrides.filter(
        (o) =>
          Boolean(o.bodyAr?.trim()) ||
          Boolean(o.bodyEn?.trim()) ||
          Boolean(o.subjectAr?.trim()) ||
          Boolean(o.subjectEn?.trim()) ||
          Boolean(o.metaTemplateName?.trim())
      ),
      isActive: existingTemplate?.isActive ?? true,
      changeReason: changeReason.trim() || null,
    });

    setSaving(false);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }

    setVersion(res.data.version);
    setChangeReason('');
    setFeedback({ kind: 'ok', text: copy.studio.savedSuccess });
    if (!existingTemplate) {
      router.push(MESSAGE_TEMPLATES_CONFIG.routes.detail(res.data.id));
    } else {
      void reloadRevisions(res.data.id);
    }
  };

  const handleRestore = async (targetVersion: number): Promise<void> => {
    if (!existingTemplate || !canManage) return;
    setSaving(true);
    setFeedback(null);
    const res = await restoreMessageTemplateRevisionAction({
      templateId: existingTemplate.id,
      targetVersion,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setTitleAr(res.data.titleAr);
    setTitleEn(res.data.titleEn);
    setSubjectAr(res.data.subjectAr ?? '');
    setSubjectEn(res.data.subjectEn ?? '');
    setBodyAr(res.data.bodyAr);
    setBodyEn(res.data.bodyEn);
    setSupportedChannels(res.data.supportedChannels);
    setOverrides(res.data.channelOverrides);
    setVersion(res.data.version);
    setFeedback({ kind: 'ok', text: copy.studio.restoredSuccess });
    void reloadRevisions(res.data.id);
  };

  const handleResetDefault = async (): Promise<void> => {
    if (!existingTemplate || !isSystem || !canManage) return;
    if (!window.confirm(copy.studio.confirmReset)) return;
    setSaving(true);
    setFeedback(null);
    const res = await resetSystemTemplateAction(existingTemplate.id);
    setSaving(false);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setTitleAr(res.data.titleAr);
    setTitleEn(res.data.titleEn);
    setSubjectAr(res.data.subjectAr ?? '');
    setSubjectEn(res.data.subjectEn ?? '');
    setBodyAr(res.data.bodyAr);
    setBodyEn(res.data.bodyEn);
    setSupportedChannels(res.data.supportedChannels);
    setOverrides(res.data.channelOverrides);
    setMetaTemplateName('');
    setMetaVarOrderText('');
    setVersion(res.data.version);
    setFeedback({ kind: 'ok', text: copy.studio.resetSuccess });
    void reloadRevisions(res.data.id);
  };

  const BackIcon = isEn ? ArrowLeft : ArrowRight;

  return (
    <form
      onSubmit={handleSave}
      dir={isEn ? 'ltr' : 'rtl'}
      className="space-y-5 pb-12"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <Link
            href={MESSAGE_TEMPLATES_CONFIG.routes.catalog}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#1C3B2B]"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{copy.backToCatalog}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-black text-[#1C3B2B]">
              {existingTemplate ? copy.studio.editTitle : copy.studio.createTitle}
            </h1>
            {isSystem && (
              <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-[#1C3B2B] text-[10px]">
                <Lock className="w-3 h-3 me-1" />
                {copy.badges.systemLocked}
              </Badge>
            )}
            {existingTemplate && (
              <Badge variant="gold" className="text-[10px]">
                {copy.badges.version(version)}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && isSystem && existingTemplate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => void handleResetDefault()}
              className="text-xs font-bold"
            >
              <RotateCcw className="w-3.5 h-3.5 me-1.5" />
              {copy.actions.resetDefault}
            </Button>
          )}
          {canManage && (
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-extrabold"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 me-1.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 me-1.5 text-[#E7C67A]" />
              )}
              <span>{saving ? copy.actions.saving : copy.actions.save}</span>
            </Button>
          )}
        </div>
      </div>

      {!canManage && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
          {copy.studio.readOnlyNotice}
        </div>
      )}

      {isSystem && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-semibold text-[#1C3B2B] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{copy.studio.systemNotice}</span>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold flex items-center gap-2 ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Split Pane */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Authoring Pane */}
        <div className="xl:col-span-7 space-y-4">
          {/* Identity */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
            <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.identitySection}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.titleAr}</span>
                <input
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  disabled={!canManage}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.titleEn}</span>
                <input
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  disabled={!canManage}
                  required
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.slug}</span>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  disabled={!canManage || isSystem}
                  required
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-mono disabled:opacity-60"
                />
              </label>
              {existingTemplate?.templateKey && (
                <label className="space-y-1 text-xs">
                  <span className="font-bold text-slate-700">{copy.studio.templateKey}</span>
                  <input
                    value={existingTemplate.templateKey}
                    disabled
                    dir="ltr"
                    className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-mono text-slate-600"
                  />
                </label>
              )}
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.ownerModule}</span>
                <select
                  value={ownerModule}
                  onChange={(e) => setOwnerModule(e.target.value as TemplateOwnerModule)}
                  disabled={!canManage || isSystem}
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs disabled:opacity-60"
                >
                  {TEMPLATE_OWNER_MODULES.map((m) => (
                    <option key={m} value={m}>
                      {copy.modules[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.direction}</span>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as TemplateDirection)}
                  disabled={!canManage || isSystem}
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs disabled:opacity-60"
                >
                  {TEMPLATE_DIRECTIONS.map((d) => (
                    <option key={d} value={d}>
                      {copy.directions[d]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-700">
                {copy.studio.supportedChannels}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_CHANNELS.map((ch) => {
                  const active = supportedChannels.includes(ch);
                  return (
                    <button
                      key={ch}
                      type="button"
                      disabled={!canManage}
                      onClick={() => toggleChannel(ch)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                        active
                          ? 'bg-[#1C3B2B] text-[#E7C67A] border-[#1C3B2B]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {copy.channels[ch]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Variable Palette */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-2.5">
            <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.variablesSection}</h2>
            <p className="text-[11px] text-slate-500">{copy.studio.variablesHint}</p>
            <div className="flex flex-wrap gap-1.5">
              {declaredVars.map((v) => {
                const okAr = presentAr.has(v.key);
                const okEn = presentEn.has(v.key);
                const ok = !v.required || (okAr && okEn);
                return (
                  <button
                    key={v.key}
                    type="button"
                    disabled={!canManage}
                    onClick={() => insertVariable(v.key)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-mono cursor-pointer transition ${
                      ok
                        ? 'bg-amber-50/70 border-[#C59B48]/40 text-[#1C3B2B] hover:bg-amber-100'
                        : 'bg-rose-50 border-rose-300 text-rose-800'
                    }`}
                    title={`${isEn ? v.labelEn : v.labelAr}${v.required ? ' *' : ''}`}
                  >
                    <span>{`{{${v.key}}}`}</span>
                    {v.required && <span className="font-black">*</span>}
                    {v.redactInAudit && (
                      <span className="rounded bg-slate-800 text-white px-1 text-[9px] font-sans">
                        {copy.studio.redactedBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Canonical Base Content */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.contentSection}</h2>
              <span className="text-[10px] font-mono text-slate-500">
                {copy.studio.smsSegments(smsMetrics.charCount, smsMetrics.segmentCount, smsMetrics.encoding)}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 bg-[#F9F8F6] rounded-lg px-2.5 py-1.5 font-mono">
              {copy.studio.optionalConditionHint}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.subjectAr}</span>
                <input
                  value={subjectAr}
                  onChange={(e) => setSubjectAr(e.target.value)}
                  disabled={!canManage}
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-700">{copy.studio.subjectEn}</span>
                <input
                  value={subjectEn}
                  onChange={(e) => setSubjectEn(e.target.value)}
                  disabled={!canManage}
                  dir="ltr"
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-bold text-slate-700">{copy.studio.bodyAr}</span>
              <textarea
                ref={bodyArRef}
                rows={6}
                required
                dir="rtl"
                disabled={!canManage}
                onFocus={() => setActiveEditor('ar')}
                value={bodyAr}
                onChange={(e) => setBodyAr(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 text-xs leading-relaxed focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-bold text-slate-700">{copy.studio.bodyEn}</span>
              <textarea
                ref={bodyEnRef}
                rows={6}
                required
                dir="ltr"
                disabled={!canManage}
                onFocus={() => setActiveEditor('en')}
                value={bodyEn}
                onChange={(e) => setBodyEn(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 text-xs leading-relaxed focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </label>
          </section>

          {/* Optional Channel Overrides & Meta HSM */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
            <div>
              <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.overridesSection}</h2>
              <p className="text-[11px] text-slate-500">{copy.studio.overridesSubtitle}</p>
            </div>

            {supportedChannels.includes('whatsapp') && (
              <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 space-y-2">
                <div className="text-[11px] font-extrabold text-[#1C3B2B]">
                  {copy.channels.whatsapp} — Meta HSM
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={metaTemplateName}
                    onChange={(e) => setMetaTemplateName(e.target.value)}
                    disabled={!canManage}
                    placeholder={copy.studio.metaTemplateName}
                    dir="ltr"
                    className="sm:col-span-3 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    value={metaLangAr}
                    onChange={(e) => setMetaLangAr(e.target.value)}
                    disabled={!canManage}
                    placeholder={copy.studio.metaLangAr}
                    dir="ltr"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    value={metaLangEn}
                    onChange={(e) => setMetaLangEn(e.target.value)}
                    disabled={!canManage}
                    placeholder={copy.studio.metaLangEn}
                    dir="ltr"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                  <input
                    value={metaVarOrderText}
                    onChange={(e) => setMetaVarOrderText(e.target.value)}
                    disabled={!canManage}
                    placeholder={copy.studio.metaVarOrder}
                    dir="ltr"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {supportedChannels.includes('email') && (
              <div className="rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#1C3B2B]">
                    {copy.channels.email}
                  </span>
                  <select
                    disabled={!canManage}
                    value={overrides.find((o) => o.channel === 'email')?.formatMode ?? 'plain_text'}
                    onChange={(e) =>
                      updateOverride('email', {
                        formatMode: e.target.value as 'plain_text' | 'rich_html',
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                  >
                    <option value="plain_text">{copy.studio.emailModePlain}</option>
                    <option value="rich_html">{copy.studio.emailModeRich}</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  disabled={!canManage}
                  placeholder={copy.studio.bodyAr}
                  value={overrides.find((o) => o.channel === 'email')?.bodyAr ?? ''}
                  onChange={(e) => updateOverride('email', { bodyAr: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs font-mono"
                />
                <textarea
                  rows={3}
                  dir="ltr"
                  disabled={!canManage}
                  placeholder={copy.studio.bodyEn}
                  value={overrides.find((o) => o.channel === 'email')?.bodyEn ?? ''}
                  onChange={(e) => updateOverride('email', { bodyEn: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs font-mono"
                />
              </div>
            )}

            {canManage && (
              <label className="block space-y-1 text-xs pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700">{copy.studio.changeReason}</span>
                <input
                  value={changeReason}
                  onChange={(e) => setChangeReason(e.target.value)}
                  placeholder={copy.studio.changeReasonPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
                />
              </label>
            )}
          </section>
        </div>

        {/* Live Preview & Governance Pane */}
        <div className="xl:col-span-5 space-y-4 xl:sticky xl:top-4">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.previewSection}</h2>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setPreviewLocale('ar')}
                  className={`px-2 py-0.5 rounded-md cursor-pointer ${
                    previewLocale === 'ar' ? 'bg-white text-[#1C3B2B] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  AR
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLocale('en')}
                  className={`px-2 py-0.5 rounded-md cursor-pointer ${
                    previewLocale === 'en' ? 'bg-white text-[#1C3B2B] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {supportedChannels.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setPreviewChannel(ch)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                    previewChannel === ch
                      ? 'bg-[#1C3B2B] text-[#E7C67A] border-[#1C3B2B]'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {copy.channels[ch]}
                </button>
              ))}
            </div>

            {/* Channel-Specific Preview Frame */}
            {previewChannel === 'email' ? (
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-[#F9F8F6]">
                <div className="bg-slate-100 px-3 py-1.5 text-[11px] text-slate-700 border-b border-slate-200 font-bold truncate">
                  {livePreview.subject || '—'}
                </div>
                <iframe
                  title="Email Preview"
                  sandbox=""
                  srcDoc={livePreview.htmlBody ?? ''}
                  className="w-full h-72 bg-white border-0"
                />
              </div>
            ) : (
              <div
                dir={previewLocale === 'en' ? 'ltr' : 'rtl'}
                className="rounded-2xl border border-emerald-200/80 bg-[#E7F3EC] p-4"
              >
                <div className="rounded-2xl bg-white p-3.5 shadow-2xs space-y-1.5">
                  {livePreview.subject && (
                    <div className="text-xs font-extrabold text-[#1C3B2B]">{livePreview.subject}</div>
                  )}
                  <pre className="whitespace-pre-wrap text-xs text-slate-800 font-sans leading-relaxed">
                    {livePreview.plainTextBody}
                  </pre>
                </div>
                {livePreview.metaHsm && (
                  <div className="mt-2 rounded-lg bg-white/80 px-2.5 py-1.5 text-[10px] font-mono text-indigo-900 border border-indigo-200">
                    Meta HSM: {livePreview.metaHsm.templateName} [{livePreview.metaHsm.languageCode}] →{' '}
                    {JSON.stringify(livePreview.metaHsm.positionalParameters)}
                  </div>
                )}
              </div>
            )}

            {/* Editable Sample Vars */}
            {declaredVars.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold text-slate-600">{copy.studio.sampleVarsSection}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {declaredVars.map((v) => (
                    <label key={v.key} className="space-y-0.5 text-[10px]">
                      <span className="font-mono text-slate-500">{v.key}</span>
                      <input
                        value={sampleVars[v.key] ?? ''}
                        onChange={(e) =>
                          setSampleVars((prev) => ({ ...prev, [v.key]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-[#F9F8F6] px-2 py-1 text-[11px]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Usage Inspector */}
          {initialUsage && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-2.5">
              <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.usageSection}</h2>
              {initialUsage.references.length === 0 ? (
                <p className="text-xs text-slate-500">{copy.studio.noExternalUsage}</p>
              ) : (
                <ul className="space-y-1.5">
                  {initialUsage.references.map((ref) => (
                    <li
                      key={`${ref.sourceType}:${ref.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#F9F8F6] px-3 py-1.5 text-xs border border-slate-200/70"
                    >
                      <span className="font-bold text-slate-800 truncate">{ref.name}</span>
                      <code className="text-[10px] text-slate-500">{ref.sourceType}</code>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Revision History */}
          {existingTemplate && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#C59B48]" />
                <h2 className="text-xs font-extrabold text-[#1C3B2B]">{copy.studio.revisionsSection}</h2>
              </div>
              {revisions.length === 0 ? (
                <p className="text-xs text-slate-500">{copy.studio.noRevisions}</p>
              ) : (
                <ul className="space-y-2 max-h-64 overflow-y-auto">
                  {revisions.map((rev) => (
                    <li
                      key={rev.id}
                      className="rounded-xl border border-slate-200/80 bg-[#F9F8F6] p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#1C3B2B]">v{rev.version}</span>
                        <span className="text-[10px] font-mono text-slate-500">{rev.createdAt}</span>
                      </div>
                      <div className="text-[11px] text-slate-600">{rev.actorId}</div>
                      {rev.changeReason && (
                        <div className="text-[11px] text-slate-700 italic">{rev.changeReason}</div>
                      )}
                      {canManage && rev.version !== version && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={saving}
                          onClick={() => void handleRestore(rev.version)}
                          className="h-6 px-2 text-[10px] font-bold mt-1"
                        >
                          {copy.actions.restoreVersion(rev.version)}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </form>
  );
}
