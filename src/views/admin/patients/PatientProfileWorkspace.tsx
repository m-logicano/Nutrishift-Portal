'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarDays,
  ClipboardCheck,
  FileText,
  History,
  Library,
  Loader2,
  MessageSquareText,
  Receipt,
  RefreshCw,
  Scale,
  UserRound,
} from 'lucide-react';
import type { AppointmentDoc, PatientDoc } from '@/lib/erpnext/types';
import { getClinicToday } from '@/lib/timezone';
import type { AdminUiLocale } from '@/config/locale';
import {
  PATIENT_PROFILE_CONFIG,
  PATIENT_PROFILE_SECTIONS,
  type PatientProfileSectionKey,
} from '@/config/patient-profile';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import {
  computeVisitKpis,
  type PatientClinicalFlags,
  type SubscriptionExpirySnapshot,
} from '@/lib/patients/patient-profile-metrics';
import {
  type PatientProfileSectionsBundle,
  type SectionFetchResult,
} from '@/actions/patient-profile';
import { PatientFullDossierCards } from '@/components/admin/patients/PatientFullDossierCards';
import { PatientOverviewKpiStrip } from '@/components/admin/patients/PatientOverviewKpiStrip';
import { PatientAppointmentsList } from '@/components/admin/patients/PatientAppointmentsList';
import { PatientDocumentsGrid } from '@/components/admin/patients/PatientDocumentsGrid';
import { PatientAssessmentsPanel } from '@/components/admin/patients/PatientAssessmentsPanel';
import { PatientVitalsTable } from '@/components/admin/patients/PatientVitalsTable';
import { PatientInBodyQuickCapture } from '@/components/admin/patients/PatientInBodyQuickCapture';
import { PatientInBodyTrendsCard } from '@/components/admin/patients/PatientInBodyTrendsCard';
import { PatientInBodyHistoryTable } from '@/components/admin/patients/PatientInBodyHistoryTable';
import { PatientInvoicesList } from '@/components/admin/patients/PatientInvoicesList';
import { PatientAuditLogTable } from '@/components/admin/patients/PatientAuditLogTable';
import { PatientInvestigationsSection } from '@/components/admin/investigations/PatientInvestigationsSection';
import { PatientCommunicationsPanel } from '@/components/admin/patients/communications/PatientCommunicationsPanel';
import { PatientGrantedResourcesPanel } from '@/components/admin/patients/PatientGrantedResourcesPanel';
import { getResourcesCopy } from '@/copy/resources';
import { getInvestigationsCopy } from '@/copy/investigations';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type {
  ActivePractitionerOption,
  PatientEditCapabilities,
} from '@/modules/patients/domain/admin-patient-edit.types';
import Link from 'next/link';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface PatientProfileWorkspaceProps {
  readonly profile: PatientDoc;
  readonly age: number | null;
  readonly subscriptionSnapshot: SubscriptionExpirySnapshot;
  readonly clinicalFlags: PatientClinicalFlags;
  readonly initialSection?: PatientProfileSectionKey;
  readonly locale?: AdminUiLocale;
  readonly editCapabilities?: PatientEditCapabilities;
  readonly practitioners?: readonly ActivePractitionerOption[];
}

interface WorkspaceTabMeta {
  readonly key: PatientProfileSectionKey;
  readonly label: string;
  readonly icon: React.ComponentType<{ className?: string }>;
  readonly accentClass: string;
}

function resolveTodayActiveAppointmentId(appointments: readonly AppointmentDoc[]): string | null {
  const today = getClinicToday();
  const excluded: readonly string[] = PATIENT_PROFILE_CONFIG.appointmentStatusBuckets.cancelledOrNoShow;
  const todaysActive = appointments.filter((appt) => {
    const apptDate = (appt.appointment_date || appt.encounter_date || '').trim().slice(0, 10);
    return apptDate === today && !excluded.includes(appt.status);
  });
  if (todaysActive.length === 0) return null;
  const openVisit = todaysActive.find((a) => a.status !== 'Closed');
  return (openVisit ?? todaysActive[0]).name;
}

function getSectionCount(
  key: PatientProfileSectionKey,
  bundle: PatientProfileSectionsBundle | null
): number | null {
  if (!bundle || key === 'data') return null;
  if (key === 'appointments' && bundle.appointments.ok) return bundle.appointments.data.appointments.length;
  if (key === 'communications' && bundle.communications.ok) return bundle.communications.data.messages.length;
  if (key === 'resources' && bundle.resources.ok) {
    const { clinicToday, registeredAssets, digitalProducts } = bundle.resources.data;
    const activeClinic = registeredAssets.filter(
      (r) => !r.entitlement.revokedAt && r.asset.isActive && (!r.entitlement.validUntil || r.entitlement.validUntil >= clinicToday)
    ).length;
    return activeClinic + digitalProducts.length;
  }
  if (key === 'documents' && bundle.documents.ok) return bundle.documents.data.length;
  if (key === 'assessments' && bundle.assessments.ok) return bundle.assessments.data.assessments.length;
  if (key === 'vitals' && bundle.vitals.ok) return bundle.vitals.data.length;
  if (key === 'inbody' && bundle.inbody.ok) return bundle.inbody.data.length;
  if (key === 'investigations' && bundle.investigations.ok)
    return bundle.investigations.data.results.length;
  if (key === 'invoices' && bundle.invoices.ok) return bundle.invoices.data.length;
  if (key === 'audit' && bundle.audit.ok) return bundle.audit.data.length;
  return null;
}

function SectionLoadingCard({ message }: { readonly message: string }): React.ReactElement {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-10 flex flex-col items-center justify-center gap-3 text-slate-500 shadow-2xs">
      <Loader2 className="w-6 h-6 animate-spin text-[#1C3B2B]" />
      <span className="text-xs font-semibold">{message}</span>
    </div>
  );
}

function SectionErrorCard({
  error,
  navCopy,
  onRetry,
}: {
  readonly error: string;
  readonly navCopy: PatientProfileCopy['navigation'];
  readonly onRetry: () => void;
}): React.ReactElement {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50/80 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-xs">
          <div className="font-extrabold text-rose-900">{navCopy.sectionLoadFailed}</div>
          <p className="text-rose-800">{error}</p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        className="bg-white border-rose-200 text-rose-900 hover:bg-rose-100 text-xs font-bold shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5 me-1.5" />
        <span>{navCopy.retrySection}</span>
      </Button>
    </div>
  );
}

function renderGuardedSection<T>(
  result: SectionFetchResult<T> | undefined,
  navCopy: PatientProfileCopy['navigation'],
  onRetry: () => void,
  renderData: (data: T) => React.ReactElement
): React.ReactElement {
  if (!result) {
    return <SectionLoadingCard message={navCopy.loadingSection} />;
  }
  if (!result.ok) {
    return <SectionErrorCard error={result.error} navCopy={navCopy} onRetry={onRetry} />;
  }
  return renderData(result.data);
}

/**
 * Unified Single-Patient Clinical Workspace with instant 0ms in-memory tab switching.
 * Renders "البيانات" immediately on first paint and silently warms the remaining 7 sections in parallel.
 */
export function PatientProfileWorkspace({
  profile,
  age,
  subscriptionSnapshot,
  clinicalFlags,
  initialSection = PATIENT_PROFILE_CONFIG.defaultSection,
  locale = 'ar',
  editCapabilities,
  practitioners,
}: PatientProfileWorkspaceProps): React.ReactElement {
  const safeInitial = PATIENT_PROFILE_SECTIONS.includes(initialSection)
    ? initialSection
    : PATIENT_PROFILE_CONFIG.defaultSection;

  const [activeSection, setActiveSection] = useState<PatientProfileSectionKey>(safeInitial);
  const [bundle, setBundle] = useState<PatientProfileSectionsBundle | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const diagCopy = getDiagnosticsCopy(locale);
  const profileCopy = getPatientProfileCopy(locale);
  const navCopy = profileCopy.navigation;
  const dir = locale === 'en' ? 'ltr' : 'rtl';

  const broadcastSyncState = useCallback(
    (syncing: boolean): void => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(PATIENT_PROFILE_CONFIG.events.syncStateChanged, {
            detail: { patientId: profile.name, isSyncing: syncing },
          })
        );
      }
    },
    [profile.name]
  );

  const fetchSectionsBundle = useCallback(
    async (signal?: AbortSignal): Promise<PatientProfileSectionsBundle> => {
      const baseUrl = PATIENT_PROFILE_CONFIG.api.sectionsBundle(profile.name);
      const url = profile.customer
        ? `${baseUrl}?customerId=${encodeURIComponent(profile.customer)}`
        : baseUrl;

      const res = await fetch(url, { cache: 'no-store', signal });
      if (!res.ok) {
        throw new Error(navCopy.sectionLoadFailed);
      }
      return (await res.json()) as PatientProfileSectionsBundle;
    },
    [profile.name, profile.customer, navCopy.sectionLoadFailed]
  );

  const handleRefreshBundle = useCallback(async () => {
    broadcastSyncState(true);
    setSyncError(null);
    try {
      const result = await fetchSectionsBundle();
      setBundle(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : navCopy.sectionLoadFailed;
      console.error('[PatientProfileWorkspace] Failed to refresh patient sections:', err);
      setSyncError(msg);
    } finally {
      broadcastSyncState(false);
    }
  }, [broadcastSyncState, fetchSectionsBundle, navCopy.sectionLoadFailed]);

  useEffect(() => {
    const controller = new AbortController();

    async function warmSections(): Promise<void> {
      broadcastSyncState(true);
      try {
        const result = await fetchSectionsBundle(controller.signal);
        setBundle(result);
        setSyncError(null);
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }
        const msg = err instanceof Error ? err.message : navCopy.sectionLoadFailed;
        console.error('[PatientProfileWorkspace] Failed to warm patient sections:', err);
        setSyncError(msg);
      } finally {
        if (!controller.signal.aborted) {
          broadcastSyncState(false);
        }
      }
    }

    const handleExternalRefresh = (event: Event): void => {
      const detail = (event as CustomEvent<{ patientId?: string }>).detail;
      if (!detail?.patientId || detail.patientId === profile.name) {
        void handleRefreshBundle();
      }
    };

    void warmSections();
    window.addEventListener(PATIENT_PROFILE_CONFIG.events.refreshRequested, handleExternalRefresh);
    return () => {
      controller.abort();
      window.removeEventListener(
        PATIENT_PROFILE_CONFIG.events.refreshRequested,
        handleExternalRefresh
      );
    };
  }, [
    profile.name,
    broadcastSyncState,
    fetchSectionsBundle,
    handleRefreshBundle,
    navCopy.sectionLoadFailed,
  ]);

  const handleSelectSection = (nextKey: PatientProfileSectionKey): void => {
    setActiveSection(nextKey);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextKey === PATIENT_PROFILE_CONFIG.defaultSection) {
        url.searchParams.delete('section');
      } else {
        url.searchParams.set('section', nextKey);
      }
      window.history.replaceState(null, '', url.toString());
    }
  };

  const tabs: readonly WorkspaceTabMeta[] = [
    { key: 'data', label: diagCopy.patientTabs.overview, icon: UserRound, accentClass: 'text-[#1C3B2B]' },
    { key: 'appointments', label: diagCopy.patientTabs.appointments, icon: CalendarDays, accentClass: 'text-emerald-600' },
    {
      key: 'communications',
      label: getResourcesCopy(locale).patientComms.tabLabel,
      icon: MessageSquareText,
      accentClass: 'text-[#C59B48]',
    },
    {
      key: 'resources',
      label: getResourcesCopy(locale).patientLibrary.tabLabel,
      icon: Library,
      accentClass: 'text-[#1C3B2B]',
    },
    { key: 'documents', label: diagCopy.patientTabs.documents, icon: FileText, accentClass: 'text-amber-600' },
    { key: 'assessments', label: diagCopy.patientTabs.assessments, icon: ClipboardCheck, accentClass: 'text-indigo-600' },
    { key: 'vitals', label: diagCopy.patientTabs.vitals, icon: Activity, accentClass: 'text-teal-600' },
    { key: 'inbody', label: diagCopy.patientTabs.inbody, icon: Scale, accentClass: 'text-emerald-700' },
    {
      key: 'investigations',
      label: getInvestigationsCopy(locale).nav.patientSectionTitle,
      icon: FlaskConical,
      accentClass: 'text-[#1C3B2B]',
    },
    { key: 'invoices', label: diagCopy.patientTabs.invoices, icon: Receipt, accentClass: 'text-purple-600' },
    { key: 'audit', label: diagCopy.patientTabs.audit, icon: History, accentClass: 'text-cyan-600' },
  ];

  const criticalInvestigationAlerts = bundle?.investigations.ok
    ? bundle.investigations.data.criticalAlerts
    : [];
  const todayActiveAppointmentId = bundle?.appointments.ok
    ? resolveTodayActiveAppointmentId(bundle.appointments.data.appointments)
    : null;

  return (
    <div dir={dir} className="space-y-4">
      {criticalInvestigationAlerts.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-900 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{getInvestigationsCopy(locale).dossier.criticalBannerTitle}</span>
          </div>
          <Link
            href={INVESTIGATIONS_CONFIG.routes.resultReview(criticalInvestigationAlerts[0]!.resultId)}
            className="underline font-bold"
          >
            {getInvestigationsCopy(locale).queue.openReview}
          </Link>
        </div>
      )}

      {/* Instant Tab Bar */}
      <div
        role="tablist"
        aria-label={navCopy.navAriaLabel}
        className="w-full flex items-center justify-start p-1.5 bg-white border border-slate-200/90 rounded-2xl overflow-x-auto shadow-2xs gap-1.5"
      >
        {tabs.map((tab) => {
          const isActive = activeSection === tab.key;
          const Icon = tab.icon;
          const count = getSectionCount(tab.key, bundle);
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectSection(tab.key)}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C3B2B]/30 ${
                isActive
                  ? 'bg-[#1C3B2B] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-[#F9F8F6] hover:text-slate-950'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#E7C67A]' : tab.accentClass}`} />
              <span>{tab.label}</span>
              {count !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                    isActive ? 'bg-white/15 text-[#E7C67A]' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Loud Global Bundle Error Banner (if server action itself rejected) */}
      {syncError && activeSection !== 'data' && (
        <SectionErrorCard
          error={syncError}
          navCopy={navCopy}
          onRetry={() => void handleRefreshBundle()}
        />
      )}

      {/* Tab 1: البيانات (Instant SSR First Paint) */}
      {activeSection === 'data' && (
        <PatientFullDossierCards
          profile={profile}
          age={age}
          subscriptionSnapshot={subscriptionSnapshot}
          clinicalFlags={clinicalFlags}
          layout="grid"
          locale={locale}
          assessments={bundle?.assessments.ok ? bundle.assessments.data.assessments : []}
          isAssessmentsLoading={!bundle}
          editCapabilities={editCapabilities}
          practitioners={practitioners}
        />
      )}

      {/* Tab 2: المواعيد */}
      {activeSection === 'appointments' &&
        renderGuardedSection(bundle?.appointments, navCopy, () => void handleRefreshBundle(), (data) => (
          <div className="space-y-4">
            <PatientOverviewKpiStrip
              profile={profile}
              visitKpis={computeVisitKpis(data.appointments)}
              subscriptionSnapshot={subscriptionSnapshot}
              clinicalFlags={clinicalFlags}
              locale={locale}
            />
            <PatientAppointmentsList
              appointments={data.appointments}
              patientId={profile.name}
              patientName={profile.patient_name || profile.name}
              patientPhone={profile.mobile || undefined}
              summariesByAppointment={data.summariesByAppointment}
              locale={locale}
            />
          </div>
        ))}

      {/* Tab 2b: التواصل والرسائل والأتمتة */}
      {activeSection === 'communications' &&
        renderGuardedSection(bundle?.communications, navCopy, () => void handleRefreshBundle(), (commsData) => (
          <PatientCommunicationsPanel
            patientId={profile.name}
            patientName={profile.patient_name || profile.name}
            initialData={commsData}
            locale={locale}
          />
        ))}

      {/* Tab 2c: المكتبة والموارد الممنوحة (مستقل عن التواصل) */}
      {activeSection === 'resources' &&
        renderGuardedSection(bundle?.resources, navCopy, () => void handleRefreshBundle(), (resourcesData) => (
          <PatientGrantedResourcesPanel
            patientId={profile.name}
            data={resourcesData}
            locale={locale}
            onChanged={() => void handleRefreshBundle()}
          />
        ))}

      {/* Tab 3: المستندات */}
      {activeSection === 'documents' &&
        renderGuardedSection(bundle?.documents, navCopy, () => void handleRefreshBundle(), (files) => (
          <PatientDocumentsGrid
            files={files}
            locale={locale}
            patientId={profile.name}
            patientName={profile.patient_name || profile.name}
            onDocumentsChanged={() => void handleRefreshBundle()}
          />
        ))}

      {/* Tab 4: التقييمات الطبية */}
      {activeSection === 'assessments' &&
        renderGuardedSection(bundle?.assessments, navCopy, () => void handleRefreshBundle(), (data) => (
          <PatientAssessmentsPanel
            patientId={profile.name}
            patientName={profile.patient_name || profile.name}
            patientPhone={profile.mobile}
            assessments={data.assessments}
            dispatches={data.dispatches}
            appointments={bundle?.appointments.ok ? bundle.appointments.data.appointments : []}
            appointmentsError={
              bundle?.appointments && !bundle.appointments.ok ? bundle.appointments.error : null
            }
            formCatalog={data.formCatalog}
            recommendationDispatchByAssessmentId={data.recommendationDispatchByAssessmentId}
            locale={locale}
          />
        ))}

      {/* Tab 5: المؤشرات الحيوية */}
      {activeSection === 'vitals' &&
        renderGuardedSection(bundle?.vitals, navCopy, () => void handleRefreshBundle(), (vitals) => (
          <PatientVitalsTable
            vitalSigns={vitals}
            locale={locale}
            patientId={profile.name}
            patientName={profile.patient_name || profile.name}
            defaultAppointmentId={todayActiveAppointmentId}
            canDelete={Boolean(editCapabilities?.canEditClinical)}
            onVitalsSaved={() => void handleRefreshBundle()}
            onVitalsDeleted={() => void handleRefreshBundle()}
          />
        ))}

      {/* Tab 6: قياسات InBody */}
      {activeSection === 'inbody' &&
        renderGuardedSection(bundle?.inbody, navCopy, () => void handleRefreshBundle(), (assessments) => (
          <div className="space-y-4">
            <header className="pt-0.5 space-y-1">
              <h2 className="text-lg font-bold text-slate-900">{diagCopy.patientInBody.title}</h2>
              <p className="text-xs text-slate-500">{diagCopy.patientInBody.subtitle}</p>
            </header>
            <PatientInBodyQuickCapture
              patientId={profile.name}
              appointmentId={todayActiveAppointmentId}
              locale={locale}
            />
            <PatientInBodyTrendsCard assessments={assessments} locale={locale} />
            <PatientInBodyHistoryTable
              assessments={assessments}
              locale={locale}
              patientName={profile.patient_name || profile.name}
              patientCode={profile.name}
              patientAge={age}
              patientGender={profile.sex || null}
            />
          </div>
        ))}

      {/* Tab 7: التحاليل والأشعة */}
      {activeSection === 'investigations' &&
        renderGuardedSection(bundle?.investigations, navCopy, () => void handleRefreshBundle(), (invData) => (
          <PatientInvestigationsSection
            locale={locale}
            patientId={profile.name}
            practitionerId={profile.primary_healthcare_practitioner || 'system'}
            data={invData}
            onRefresh={() => void handleRefreshBundle()}
          />
        ))}

      {/* Tab 7: الفواتير والمدفوعات */}
      {activeSection === 'invoices' &&
        renderGuardedSection(bundle?.invoices, navCopy, () => void handleRefreshBundle(), (invoices) => (
          <PatientInvoicesList invoices={invoices} locale={locale} />
        ))}

      {/* Tab 8: سجل التدقيق */}
      {activeSection === 'audit' &&
        renderGuardedSection(bundle?.audit, navCopy, () => void handleRefreshBundle(), (logs) => (
          <PatientAuditLogTable auditLogs={logs} locale={locale} />
        ))}
    </div>
  );
}
