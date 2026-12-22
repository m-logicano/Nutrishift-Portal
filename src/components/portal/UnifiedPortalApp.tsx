'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useLocale } from '@/lib/i18n/LocaleContext';
import type { SupportedLocale } from '@/lib/i18n/types';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { NutriAuthModal } from '@/components/portal/NutriAuthModal';
import { MeasurementModal } from '@/components/portal/MeasurementModal';
import { InvoiceReceiptModal } from '@/components/portal/InvoiceReceiptModal';
import { AppointmentsWidget } from '@/components/portal/AppointmentsWidget';
import { AppointmentBookingModal } from '@/components/portal/AppointmentBookingModal';
import { PatientUploadDocumentModal } from '@/components/portal/PatientUploadDocumentModal';
import { DocumentPreviewDialog, PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { AssessmentLinkActions } from '@/components/assessments/AssessmentLinkActions';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';
import type { Appointment, Encounter } from '@/modules/appointments/types';
import type { PublicStoreProduct, PurchasedDigitalProduct } from '@/lib/erpnext/types';
import { MarketingRedirectBanner } from '@/components/subscriptions/MarketingRedirectBanner';
import { PatientSubscriptionCard } from '@/components/portal/PatientSubscriptionCard';
import { calculateSubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription-telemetry';
import type { PlanTier } from '@/modules/subscriptions/domain/subscription.types';
import { CustomerHubSection } from '@/components/portal/CustomerHubSection';
import { ApplyAsPatientDialog } from '@/components/portal/ApplyAsPatientDialog';
import { PortalAccountCard } from '@/components/portal/PortalAccountCard';
import { ProfileEditModal } from '@/components/portal/ProfileEditModal';
import { ChangePasswordModal } from '@/components/portal/ChangePasswordModal';
import type { PortalProfileSnapshot } from '@/modules/patients/domain/portal-profile.types';
import { getPortalProfileCopy } from '@/copy/portal-profile';
import { PORTAL_CUSTOMER_COPY_AR } from '@/copy/portal-customer.ar';
import { PORTAL_CUSTOMER_COPY_EN } from '@/copy/portal-customer.en';
import { buildGhostCmsUrl } from '@/config/ghost';
import { STORAGE_CONFIG, type DocumentCategory } from '@/config/storage';
import { PortalFollowUpPhotosGallery } from '@/components/portal/PortalFollowUpPhotosGallery';
import {
  mapClinicalDocumentToPortalItem,
  type PatientFileData,
  type PortalFileCategory,
} from '@/modules/storage/domain/portal-file.mapper';

export type { PatientFileData, PortalFileCategory };

export interface PatientProfileData {
  patientId: string;
  patientName: string;
  email: string;
  bloodGroup?: string | null;
  country?: string | null;
  status?: string | null;
  planName?: string | null;
  planCost?: string | null;
  planInvoiceId?: string | null;
  planDate?: string | null;
  planDoctor?: string | null;
}

export interface VitalSignRecord {
  name: string;
  date: string;
  time?: string;
  weight: number;
  height?: number | null;
  upperWaist?: number | null;
  lowerWaist?: number | null;
  bmi?: number | null;
  adherence?: string;
  notes?: string;
}

export interface InvoiceRecord {
  id: string;
  date: string;
  planName: string;
  amount: string;
  status: string;
}

export interface PendingPortalAssessment {
  appointmentId: string;
  patientId: string;
  patientName?: string;
  assessmentUrl: string;
  dispatchStatus?: DispatchStatus;
  submittedAssessmentId?: string | null;
}

interface UnifiedPortalAppProps {
  sessionUser?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    patientId?: string;
    customerId?: string;
    kind?: 'customer' | 'patient' | 'staff';
  } | null;
  isCustomer?: boolean;
  customerId?: string;
  profile?: PatientProfileData | null;
  portalProfile?: PortalProfileSnapshot | null;
  vitalSigns?: VitalSignRecord[];
  patientFiles?: PatientFileData[];
  invoices?: InvoiceRecord[];
  appointments?: Appointment[];
  encounters?: Encounter[];
  purchasedProducts?: PurchasedDigitalProduct[];
  storeProducts?: PublicStoreProduct[];
  carePackages?: unknown;
  pendingAssessment?: PendingPortalAssessment | null;
  clinicWhatsapp?: string;
  clinicEmail?: string;
}

export function UnifiedPortalApp({
  sessionUser,
  isCustomer = false,
  customerId,
  profile,
  portalProfile = null,
  vitalSigns = [],
  patientFiles = [],
  invoices = [],
  appointments = [],
  encounters = [],
  purchasedProducts = [],
  storeProducts: initialStoreProducts,
  pendingAssessment = null,
}: UnifiedPortalAppProps) {
  const router = useRouter();
  // Internationalization & Context
  const { locale, config, t, setLocale } = useLocale();
  const currentLang = locale;
  const [selectedCurrency] = useState<'SAR' | 'EGP' | 'AED' | 'USD' | null>(null);
  const activeCurrency = selectedCurrency || config.currency;

  // Navigation & Workspace State
  const [activeTab, setActiveTab] = useState<string>('hub');
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [filesFilter, setFilesFilter] = useState<PortalFileCategory>('diet_plan');
  const [uploadedPortalFiles, setUploadedPortalFiles] = useState<PatientFileData[]>([]);
  const [uploadDocInitialCategory, setUploadDocInitialCategory] = useState<DocumentCategory>(
    STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY
  );

  // Modals State
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'signin' | 'signup'>('signin');
  const [measurementModalOpen, setMeasurementModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [uploadDocModalOpen, setUploadDocModalOpen] = useState(false);
  const [isApplyPatientOpen, setIsApplyPatientOpen] = useState(false);
  const [profileEditModalOpen, setProfileEditModalOpen] = useState(false);
  const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewableDocument | null>(null);
  const [portalAppointments, setPortalAppointments] = useState<Appointment[]>(appointments);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(null);
  const [financialSubTab, setFinancialSubTab] = useState<'subscriptions' | 'receipts'>('subscriptions');

  // Sync hash routing on mount
  useEffect(() => {
    function handleHash() {
      const h = window.location.hash.toLowerCase();
      if (h.includes('profile')) setActiveTab('profile');
      else if (h.includes('packages')) setActiveTab('packages');
      else if (h.includes('products')) setActiveTab('products');
      else if (h.includes('topics')) setActiveTab('topics');
      else if (h.includes('contact')) setActiveTab('contact');
      else if (h.includes('hub')) setActiveTab('hub');

      if (h.includes('/portal/signup')) {
        setAuthModalTab('signup');
        setAuthModalOpen(true);
      } else if (h.includes('/portal/signin')) {
        setAuthModalTab('signin');
        setAuthModalOpen(true);
      }
    }

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  // Language change handler delegated to LocaleContext
  const handleLangChange = (lang: string) => {
    const validLocales: SupportedLocale[] = ['sa', 'eg', 'ae', 'ar', 'en'];
    if (validLocales.includes(lang as SupportedLocale)) {
      setLocale(lang as SupportedLocale);
    }
  };

  // Switch Tab smoothly
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    window.location.hash = `#tab-${tabId}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sign out handler
  const handleSignOut = async () => {
    try {
      localStorage.removeItem('nutri_demo_mode');
    } catch {}
    await signOut({ callbackUrl: '/' });
  };

  // Derived patient & customer identity
  const isWorkspaceVisible = Boolean(sessionUser || isDemoMode);
  const isEn = locale === 'en';
  const assessmentsCopy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const rawUserRecord = sessionUser as Record<string, unknown> | undefined;
  const resolvedCustomerId = customerId || (rawUserRecord?.customerId as string) || (rawUserRecord?.customer_id as string);
  const hasPatientId = Boolean(profile?.patientId || sessionUser?.patientId);
  const isCustomerUser = Boolean(
    sessionUser &&
      (isCustomer ||
        rawUserRecord?.kind === 'customer' ||
        sessionUser?.role === 'customer' ||
        !hasPatientId)
  );
  const fallbackPortalSnapshot: PortalProfileSnapshot = useMemo(
    () => ({
      kind: hasPatientId ? 'patient' : 'customer',
      email: profile?.email || sessionUser?.email || 'demo@nutri-shift.com',
      customerId: resolvedCustomerId || null,
      patientId: profile?.patientId || sessionUser?.patientId || null,
      fullName: profile?.patientName || sessionUser?.name || (isEn ? 'Valued Patient' : 'عزيزنا المشترك'),
      mobile: '',
      country: profile?.country || 'Egypt',
      countryCode: 'EG',
      governorate: '',
      city: '',
      addressLine1: '',
      addressDocName: null,
      dob: '',
      sex: null,
      bloodGroup: null,
      maritalStatus: null,
      occupation: '',
      status: profile?.status || null,
    }),
    [hasPatientId, profile, sessionUser, resolvedCustomerId, isEn]
  );
  const [savedPortalSnapshot, setSavedPortalSnapshot] = useState<PortalProfileSnapshot | null>(null);
  const activePortalSnapshot = savedPortalSnapshot || portalProfile || fallbackPortalSnapshot;

  const effectiveSessionUser = useMemo(
    () =>
      sessionUser
        ? { ...sessionUser, name: activePortalSnapshot.fullName || sessionUser.name }
        : null,
    [sessionUser, activePortalSnapshot.fullName]
  );
  const portalProfileLocale: 'ar' | 'en' = isEn ? 'en' : 'ar';
  const portalProfileCopy = getPortalProfileCopy(portalProfileLocale);

  const patientDisplayName =
    activePortalSnapshot.fullName ||
    profile?.patientName ||
    sessionUser?.name ||
    (isEn ? 'Valued Patient' : 'عزيزنا المشترك');
  const erpCode =
    activePortalSnapshot.patientId ||
    profile?.patientId ||
    sessionUser?.patientId ||
    activePortalSnapshot.customerId ||
    resolvedCustomerId ||
    '--';
  const bloodGroup = activePortalSnapshot.bloodGroup || profile?.bloodGroup || 'غير محدد';
  const country = activePortalSnapshot.country || profile?.country || 'Egypt';
  const followUpStatus = activePortalSnapshot.status || profile?.status || 'Active';

  // Latest Vitals Computation (strictly from real records; null when empty)
  const latestVital = vitalSigns[0] || null;
  const prevVital = vitalSigns[1] || null;
  const hasVitals = vitalSigns.length > 0 && latestVital !== null;
  const currentWeight = latestVital ? latestVital.weight : null;
  const currentBmi = latestVital?.bmi
    ? latestVital.bmi.toFixed(2)
    : latestVital?.weight && latestVital?.height
    ? (latestVital.weight / Math.pow(latestVital.height / 100, 2)).toFixed(2)
    : null;

  const upperWaist = latestVital?.upperWaist ?? null;
  const lowerWaist = latestVital?.lowerWaist ?? null;
  const currentWhtr =
    upperWaist !== null && latestVital?.height
      ? (upperWaist / latestVital.height).toFixed(2)
      : null;

  let weightDelta: string | null = null;
  if (latestVital && prevVital) {
    const diff = Math.round((latestVital.weight - prevVital.weight) * 10) / 10;
    if (diff < 0) weightDelta = isEn ? `▼ ${diff} kg` : `▼ ${diff} كجم هذا الشهر`;
    else if (diff > 0) weightDelta = isEn ? `▲ +${diff} kg` : `▲ +${diff} كجم`;
    else weightDelta = isEn ? 'Stable' : 'ثبات';
  }

  const upcomingAssessmentApt = portalAppointments.find(
    (apt) =>
      (apt.status === 'Scheduled' || apt.status === 'Checked In' || apt.status === 'Open') &&
      Boolean(apt.assessmentUrl)
  );
  const activePendingAssessment: PendingPortalAssessment | null =
    pendingAssessment ??
    (upcomingAssessmentApt && upcomingAssessmentApt.assessmentUrl
      ? {
          appointmentId: upcomingAssessmentApt.id,
          patientId: upcomingAssessmentApt.patientId,
          patientName: upcomingAssessmentApt.patientName,
          assessmentUrl: upcomingAssessmentApt.assessmentUrl,
          dispatchStatus: upcomingAssessmentApt.assessmentDispatchStatus,
          submittedAssessmentId: null,
        }
      : null);

  const userTier = (sessionUser?.role === 'patient' && profile?.planName
    ? profile.planName.toLowerCase().includes('vip') ? 'vip'
    : profile.planName.toLowerCase().includes('intensive') ? 'intensive'
    : profile.planName.toLowerCase().includes('elite') ? 'elite'
    : 'starter'
    : 'free') as PlanTier;
  const userExpiresAt = profile?.planDate || null;
  const subscriptionTelemetry = useMemo(() => {
    return calculateSubscriptionTelemetry({
      tier: userTier,
      expiresAt: userExpiresAt,
      startDate: profile?.planDate || null,
    });
  }, [userTier, userExpiresAt, profile?.planDate]);

  const portalFiles = useMemo(() => {
    const serverIds = new Set(patientFiles.map((f) => f.name));
    const pendingOptimistic = uploadedPortalFiles.filter((f) => !serverIds.has(f.name));
    return [...pendingOptimistic, ...patientFiles];
  }, [patientFiles, uploadedPortalFiles]);

  // Filtered files
  const filteredFiles = portalFiles.filter((f) => f.category === filesFilter);

  const openPortalUploadModal = (initialCategory: DocumentCategory): void => {
    setUploadDocInitialCategory(initialCategory);
    setUploadDocModalOpen(true);
  };

  const storeProducts = initialStoreProducts || [];
  const featuredStoreProduct = storeProducts[0] || null;
  const featuredStorePrice = featuredStoreProduct
    ? featuredStoreProduct.prices?.[activeCurrency] ||
      featuredStoreProduct.prices?.SAR ||
      featuredStoreProduct.prices?.EGP ||
      Object.values(featuredStoreProduct.prices || {})[0] ||
      null
    : null;
  const ghostTopicsUrl = buildGhostCmsUrl('topics');
  const ghostArticlesUrl = buildGhostCmsUrl('articles');
  const ghostFreeGuidesUrl = buildGhostCmsUrl('freeGuides');

  return (
    <>
      {/* 1. Header Navigation */}
      <Header
        user={effectiveSessionUser}
        erpCode={erpCode}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        currentLang={currentLang}
        onLangChange={handleLangChange}
        onOpenAuthModal={(tab) => {
          setAuthModalTab(tab);
          setAuthModalOpen(true);
        }}
        onOpenMeasurementModal={() => {
          if (isCustomerUser) {
            setIsApplyPatientOpen(true);
          } else {
            setMeasurementModalOpen(true);
          }
        }}
        onSignOut={handleSignOut}
      />

      {/* 2. Main Portal Root */}
      <main className="gh-main gh-portal-main" id="portal-root" dir={config.dir}>
        
        {/* ====================================================================
             STATE 1: GUEST / SIGN-IN GATE (Exact Ghost Card)
             ==================================================================== */}
        <div id="portal-guest-gate" className={`gh-portal-container ${isWorkspaceVisible ? 'is-hidden' : ''}`}>
          <div className="gh-portal-gate-card">
            <div className="gh-portal-gate-content">
              <span className="gh-portal-kicker" data-ns-i18n="gate_kicker">{t.authGate.badge}</span>
              <h2 className="gh-portal-gate-title" data-ns-i18n="gate_title">
                {t.authGate.title}
              </h2>
              <p className="gh-portal-gate-desc" data-ns-i18n="gate_desc">
                {t.authGate.desc}
              </p>

              <div className="gh-portal-direct-auth-row" style={{ marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '7.5px' }}>
                <button
                  type="button"
                  className="gh-btn-accent"
                  onClick={() => {
                    setAuthModalTab('signin');
                    setAuthModalOpen(true);
                  }}
                  style={{
                    fontSize: '15px',
                    padding: '9.5px 16px',
                    borderRadius: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    width: '100%',
                    boxShadow: '0 4px 14px rgba(197, 155, 72, 0.25)',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <span>🔐</span>
                  <span data-ns-i18n="gate_btn_password_google">
                    {t.authGate.btnPasswordOrGoogle}
                  </span>
                </button>
              </div>

              <div className="gh-portal-gate-links">
                <span data-ns-i18n="no_account_yet">{t.authGate.noAccount}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalTab('signup');
                    setAuthModalOpen(true);
                  }}
                  className="gh-portal-inline-link"
                  data-ns-i18n="open_new_account"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  {t.authGate.createAccountBtn}
                </button>
                <span className="gh-portal-dot">•</span>
                <button
                  type="button"
                  onClick={() => setIsDemoMode(true)}
                  className="gh-portal-demo-trigger"
                  data-ns-i18n="explore_demo"
                  style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  {t.authGate.exploreDemoBtn}
                </button>
              </div>
            </div>

            <div className="gh-portal-gate-visual">
              <div className="gh-portal-quote-box">
                <div className="quote-icon">🌿</div>
                <h3 className="quote-title" data-ns-i18n="quote_title">{t.authGate.featuresDiagnosis}</h3>
                <p className="quote-text" data-ns-i18n="quote_text">{t.authGate.featuresDiagnosisDesc}</p>
                <div className="quote-author" data-ns-i18n="quote_author">
                  {t.authGate.quoteAuthor}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
             STATE 2: MEMBER / PATIENT WORKSPACE (Exact Ghost Workspace)
             ==================================================================== */}
        <div id="portal-workspace" className={`gh-portal-container ${!isWorkspaceVisible ? 'is-hidden' : ''}`}>
          <div className="gh-portal-layout">
            
            {/* Sidebar */}
            <aside className="gh-portal-sidebar">
              <nav className="gh-portal-nav" aria-label={t.sidebar.hub}>
                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'hub' ? 'active' : ''}`}
                  data-tab="hub"
                  onClick={() => handleTabChange('hub')}
                >
                  <span className="nav-icon">📊</span>
                  <span className="nav-label" data-ns-i18n="sidebar_hub">{t.sidebar.hub}</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
                  data-tab="profile"
                  onClick={() => handleTabChange('profile')}
                >
                  <span className="nav-icon">📁</span>
                  <span className="nav-label" data-ns-i18n="sidebar_profile">{t.sidebar.profile}</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'packages' ? 'active' : ''}`}
                  data-tab="packages"
                  onClick={() => handleTabChange('packages')}
                >
                  <span className="nav-icon">🩺</span>
                  <span className="nav-label" data-ns-i18n="sidebar_packages">{t.sidebar.packages}</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'products' ? 'active' : ''}`}
                  data-tab="products"
                  onClick={() => handleTabChange('products')}
                >
                  <span className="nav-icon">📚</span>
                  <span className="nav-label" data-ns-i18n="sidebar_products">{t.sidebar.products}</span>
                </button>

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'topics' ? 'active' : ''}`}
                  data-tab="topics"
                  onClick={() => handleTabChange('topics')}
                >
                  <span className="nav-icon">📖</span>
                  <span className="nav-label" data-ns-i18n="sidebar_topics">{t.sidebar.topics}</span>
                </button>

                <div className="gh-portal-nav-divider" />

                <button
                  type="button"
                  className={`gh-nav-item ${activeTab === 'contact' ? 'active' : ''}`}
                  data-tab="contact"
                  onClick={() => handleTabChange('contact')}
                >
                  <span className="nav-icon" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                    </svg>
                  </span>
                  <span className="nav-label" data-ns-i18n="sidebar_contact">{t.sidebar.contact}</span>
                </button>
              </nav>

              <div className="gh-portal-status-card">
                <div className="status-indicator active" />
                <div className="status-details">
                  <div className="status-label" data-ns-i18n="sub_status_label">
                    {t.sidebar.subStatusLabel}
                  </div>
                  <div className="status-value">
                    <span data-ns-i18n="sub_status_active">{t.sidebar.activeMember}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabChange('profile')}
                  className="status-action-link"
                  title={t.sidebar.manageAccountTitle}
                  data-ns-i18n-title="auth_manage"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  ⚙️
                </button>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="gh-portal-sidebar-signout"
                title="تسجيل الخروج"
                data-ns-i18n="auth_signout"
              >
                {t.sidebar.signOut}
              </button>
            </aside>

            {/* Canvas */}
            <div className="gh-portal-canvas">

              {/* -------------------------------------------------------------
                   TAB 1: HUB (Dashboard Overview)
                   ------------------------------------------------------------- */}
              <section id="tab-hub" className={`gh-portal-tab-content ${activeTab === 'hub' ? 'active' : ''}`}>
                {isCustomerUser ? (
                  <CustomerHubSection
                    userName={activePortalSnapshot.fullName || sessionUser?.name || patientDisplayName || (isEn ? 'Valued Customer' : 'عزيزنا المشترك')}
                    customerId={resolvedCustomerId}
                    onOpenApplyDialog={() => setIsApplyPatientOpen(true)}
                    onNavigateTab={handleTabChange}
                    currentLang={currentLang as 'ar' | 'en'}
                  />
                ) : (
                  <>
                    {/* Hero Card */}
                    <div className="gh-portal-hero-card">
                  <div className="hero-text-side">
                    <div className="hero-badge">
                      <span className="pulse-dot" />
                      <span data-ns-i18n="hero_badge_ongoing">{t.hubTab.heroBadgeOngoing}</span>
                    </div>
                    <h2 className="hero-greeting">
                      <span data-ns-i18n="hero_welcome_prefix">{t.hubTab.welcomePrefix}</span>{' '}
                      <span id="erp-patient-display-name">{patientDisplayName}</span> 👋
                    </h2>
                    <p className="hero-desc" data-ns-i18n="hero_plan_notice">
                      {t.hubTab.heroPlanNotice}
                    </p>
                    <div className="hero-action-buttons">
                      <button
                        type="button"
                        onClick={() => setMeasurementModalOpen(true)}
                        className="gh-btn-accent"
                        data-ns-i18n="btn_update_vitals"
                      >
                        {t.hubTab.btnUpdateVitals}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTabChange('profile')}
                        className="gh-btn-light"
                        data-ns-i18n="btn_view_profile"
                      >
                        {t.hubTab.btnViewProfile}
                      </button>
                    </div>
                  </div>

                  <div className="hero-stats-side">
                    {hasVitals ? (
                      <>
                        <div className="stat-mini-card">
                          <div className="stat-header" data-ns-i18n="stat_last_weight">{t.hubTab.statLastWeight}</div>
                          <div className="stat-row-inline">
                            <div className="stat-number">
                              <span id="erp-latest-weight">{currentWeight}</span>{' '}
                              <span className="stat-unit" data-ns-i18n="stat_kg">{t.hubTab.statKg}</span>
                            </div>
                            {weightDelta && (
                              <div className="stat-delta" id="erp-weight-delta">
                                <span className="neutral" style={{ color: '#ca8a04', fontWeight: 700 }}>{weightDelta}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="stat-mini-card">
                          <div className="stat-header">{t.hubTab.statBmi}</div>
                          <div className="stat-row-inline">
                            <div className="stat-number">
                              <span id="erp-latest-bmi">{currentBmi ?? '--'}</span>
                            </div>
                            {currentBmi !== null && Number(currentBmi) >= 30 && (
                              <div className="stat-delta">
                                <span
                                  id="erp-latest-bmi-badge"
                                  style={{
                                    padding: '4px 10px',
                                    borderRadius: '8px',
                                    fontWeight: 800,
                                    fontSize: '13.5px',
                                    background: 'rgb(254, 226, 226)',
                                    color: 'rgb(153, 27, 27)',
                                    border: '1.5px solid rgb(248, 113, 113)',
                                    boxShadow: 'rgba(220, 38, 38, 0.15) 0px 2px 6px',
                                  }}
                                >
                                  <span className="bmi-danger-icon" style={{ marginLeft: '4px' }}>🚨</span> {t.hubTab.statBmiDanger}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="stat-mini-card" style={{ width: '100%' }}>
                        <div className="stat-header" style={{ fontWeight: 700, color: '#0f172a' }}>
                          {assessmentsCopy.portalEmpty.title}
                        </div>
                        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6, marginTop: '6px' }}>
                          {assessmentsCopy.portalEmpty.subtitle}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {activePendingAssessment && !activePendingAssessment.submittedAssessmentId && (
                  <div
                    style={{
                      marginBottom: '20px',
                      padding: '16px 20px',
                      borderRadius: '14px',
                      background: '#ECFDF5',
                      border: '1px solid #A7F3D0',
                    }}
                  >
                    <p style={{ fontSize: '14px', fontWeight: 700, color: '#065F46', marginBottom: '10px' }}>
                      {assessmentsCopy.portalEmpty.pendingAssessmentCta}
                    </p>
                    <AssessmentLinkActions
                      variant="patient-cta"
                      theme="light"
                      allowWhatsAppDispatch={false}
                      locale={isEn ? 'en' : 'ar'}
                      appointmentId={activePendingAssessment.appointmentId}
                      patientId={activePendingAssessment.patientId}
                      patientName={activePendingAssessment.patientName || patientDisplayName}
                      assessmentUrl={activePendingAssessment.assessmentUrl}
                      dispatchStatus={activePendingAssessment.dispatchStatus}
                      submittedAssessmentId={activePendingAssessment.submittedAssessmentId}
                    />
                  </div>
                )}

                {/* Cards Grid */}
                <div className="gh-portal-cards-grid">
                  
                  {/* Card 1: Progress */}
                  <div className="gh-card-box">
                    <div className="box-header">
                      <span className="box-icon">📈</span>
                      <h3 className="box-title" data-ns-i18n="card_progress_title">{t.hubTab.cardProgressTitle}</h3>
                    </div>
                    <div className="box-body">
                      <div className="metric-row">
                        <span className="metric-title">{t.hubTab.metricWaistTitle}</span>
                        <span className="metric-val">
                          <span id="erp-latest-upper-waist">
                            {upperWaist !== null ? `${upperWaist} ${isEn ? 'cm' : 'سم'}` : '--'}
                          </span>{' '}
                          /{' '}
                          <span id="erp-latest-lower-waist">
                            {lowerWaist !== null ? `${lowerWaist} ${isEn ? 'cm' : 'سم'}` : '--'}
                          </span>
                        </span>
                      </div>
                      <div className="metric-row">
                        <span className="metric-title">{t.hubTab.metricWhtrTitle}</span>
                        <span className="metric-val" id="erp-latest-whtr">{currentWhtr ?? '--'}</span>
                      </div>
                      <div className="metric-row">
                        <span className="metric-title">{t.hubTab.metricMetabolicClassTitle}</span>
                        <span className="metric-val" id="erp-latest-body-mass-class" style={{ fontWeight: 700, color: 'var(--ns-forest)' }}>
                          {hasVitals ? t.hubTab.metricMetabolicClassVal : '--'}
                        </span>
                      </div>
                    </div>
                    <div className="box-footer">
                      <button
                        type="button"
                        onClick={() => handleTabChange('profile')}
                        className="box-link-btn"
                        data-ns-i18n="btn_view_full_history"
                      >
                        {t.hubTab.btnViewFullHistory}
                      </button>
                    </div>
                  </div>

                  {/* Card 2: Topics */}
                  {/* Card 2: Ghost CMS Medical Encyclopedia */}
                  <div className="gh-card-box">
                    <div className="box-header">
                      <span className="box-icon">📖</span>
                      <h3 className="box-title" data-ns-i18n="card_encyclopedia_title">{t.hubTab.cardEncyclopediaTitle}</h3>
                      <span className="box-tag" data-ns-i18n="badge_new">{t.hubTab.badgeNew}</span>
                    </div>
                    <div className="box-body">
                      <h4 className="subhead-title">{t.topicsTab.title}</h4>
                      <p className="subhead-desc">
                        {t.topicsTab.ghostHubDesc}
                      </p>
                    </div>
                    <div className="box-footer">
                      <a
                        href={ghostTopicsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="box-link-btn"
                        style={{ textDecoration: 'none' }}
                      >
                        {t.topicsTab.ghostTopicsCta}
                      </a>
                    </div>
                  </div>

                  {/* Card 3: Suggested Guides (ERPNext Dynamic) */}
                  <div className="gh-card-box highlight-box">
                    <div className="box-header">
                      <span className="box-icon">⭐</span>
                      <h3 className="box-title" data-ns-i18n="card_suggested_guides">{t.hubTab.cardSuggestedGuides}</h3>
                    </div>
                    <div className="box-body">
                      {featuredStoreProduct ? (
                        <>
                          <h4 className="subhead-title">{featuredStoreProduct.title}</h4>
                          {featuredStorePrice && (
                            <div className="price-pill">{featuredStorePrice.current}</div>
                          )}
                          <p className="subhead-desc">{featuredStoreProduct.sub}</p>
                        </>
                      ) : (
                        <>
                          <h4 className="subhead-title">{t.productsTab.title}</h4>
                          <p className="subhead-desc">{t.productsTab.desc}</p>
                        </>
                      )}
                    </div>
                    <div className="box-footer">
                      <button
                        type="button"
                        onClick={() => handleTabChange('products')}
                        className="box-link-btn"
                        data-ns-i18n="btn_browse_store"
                      >
                        {t.hubTab.btnBrowseStore}
                      </button>
                    </div>
                  </div>

                </div>

                {/* Medical Hub Banner (Links to Ghost CMS) */}
                <div className="gh-portal-video-banner">
                  <a
                    href={ghostArticlesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="video-preview-thumbnail"
                    aria-label={t.topicsTab.ghostArticlesCta}
                  >
                    <div className="play-button-circle">↗</div>
                  </a>
                  <div className="video-info-content">
                    <span className="video-badge">{t.topicsTab.ghostHubBadge}</span>
                    <h3 className="video-title">
                      {t.topicsTab.title}
                    </h3>
                    <p className="video-desc">
                      {t.topicsTab.ghostHubDesc}
                    </p>
                    <a
                      href={ghostTopicsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="video-action-link"
                      style={{ textDecoration: 'none' }}
                    >
                      {t.topicsTab.ghostTopicsCta}
                    </a>
                  </div>
                </div>
              </>
            )}

          </section>

              {/* -------------------------------------------------------------
                   TAB 2: PROFILE (Medical File & Clinical History)
                   ------------------------------------------------------------- */}
              <section id="tab-profile" className={`gh-portal-tab-content ${activeTab === 'profile' ? 'active' : ''}`}>
                {profileSavedNotice && (
                  <div
                    role="status"
                    data-testid="profile-saved-banner"
                    className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-900"
                  >
                    {profileSavedNotice}
                  </div>
                )}
                {isCustomerUser ? (
                  <>
                    <PortalAccountCard
                      snapshot={activePortalSnapshot}
                      locale={portalProfileLocale}
                      isDemoMode={isDemoMode || !sessionUser}
                      onEditProfile={() => {
                        setProfileSavedNotice(null);
                        setProfileEditModalOpen(true);
                      }}
                      onChangePassword={() => setChangePasswordModalOpen(true)}
                    />
                    <div className="gh-card-box highlight-box" style={{ padding: '36px 24px', textAlign: 'center', margin: '20px 0' }}>
                      <div style={{ maxWidth: '600px', margin: '0 auto' }}>
                        <div className="box-tag" style={{ display: 'inline-block', marginBottom: '12px', background: '#FEF3C7', color: '#92400E' }}>
                          {isEn ? PORTAL_CUSTOMER_COPY_EN.profileGuidance.badge : PORTAL_CUSTOMER_COPY_AR.profileGuidance.badge}
                        </div>
                        <h3 style={{ fontSize: '22px', fontWeight: 900, marginBottom: '12px', color: 'var(--ns-forest)' }}>
                          {isEn ? PORTAL_CUSTOMER_COPY_EN.profileGuidance.title : PORTAL_CUSTOMER_COPY_AR.profileGuidance.title}
                        </h3>
                        <p style={{ color: 'var(--ns-text-muted)', lineHeight: '1.7', marginBottom: '24px', fontSize: '15px' }}>
                          {isEn ? PORTAL_CUSTOMER_COPY_EN.profileGuidance.desc : PORTAL_CUSTOMER_COPY_AR.profileGuidance.desc}
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsApplyPatientOpen(true)}
                          className="gh-btn-accent"
                          data-testid="customer-profile-apply-btn"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                        >
                          <span>{isEn ? PORTAL_CUSTOMER_COPY_EN.profileGuidance.cta : PORTAL_CUSTOMER_COPY_AR.profileGuidance.cta}</span>
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="section-title-wrap" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h2 className="section-title" data-ns-i18n="profile_tab_title">{t.profileTab.title}</h2>
                    <p className="section-desc" data-ns-i18n="profile_tab_desc">
                      {t.profileTab.desc}
                    </p>
                  </div>
                  <button type="button" onClick={handleSignOut} className="gh-profile-signout-btn" title="تسجيل الخروج" data-ns-i18n="auth_signout">
                    {t.sidebar.signOut}
                  </button>
                </div>

                {/* 1. ERP Profile Bar */}
                <div className="erp-profile-bar">
                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z" />
                      </svg>
                      <span data-ns-i18n="erp_label_id">{t.profileTab.erpLabelId}</span>
                    </span>
                    <strong id="erp-profile-id" className="erp-val erp-id">{erpCode}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                      </svg>
                      <span data-ns-i18n="erp_label_name">{t.profileTab.erpLabelName}</span>
                    </span>
                    <strong id="erp-profile-name" className="erp-val">{patientDisplayName}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon blood" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                      </svg>
                      <span data-ns-i18n="erp_label_blood">{t.profileTab.erpLabelBlood}</span>
                    </span>
                    <strong id="erp-profile-blood" className="erp-val blood-val">{bloodGroup}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                      </svg>
                      <span data-ns-i18n="erp_label_country">{t.profileTab.erpLabelCountry}</span>
                    </span>
                    <strong id="erp-profile-country" className="erp-val" data-ns-i18n="erp_country_val">{country}</strong>
                  </div>

                  <div className="erp-stat-box">
                    <span className="erp-label">
                      <svg className="erp-icon" viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                      </svg>
                      <span data-ns-i18n="erp_label_status">{t.profileTab.erpLabelStatus}</span>
                    </span>
                    <div className="erp-status-badge active" id="erp-patient-status-badge">{followUpStatus}</div>
                  </div>
                </div>

                {/* 1b. Self-Service Account & Contact Card */}
                <PortalAccountCard
                  snapshot={activePortalSnapshot}
                  locale={portalProfileLocale}
                  isDemoMode={isDemoMode || !sessionUser}
                  onEditProfile={() => {
                    setProfileSavedNotice(null);
                    setProfileEditModalOpen(true);
                  }}
                  onChangePassword={() => setChangePasswordModalOpen(true)}
                />

                {/* 2. Clinical Files Card */}
                <div className="gh-portal-files-card">
                  <div className="files-header-row" style={{ display: 'flex', flexDirection: 'column', gap: '12.5px', marginBottom: '18px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <h3 className="card-subtitle" style={{ margin: 0 }} data-ns-i18n="files_section_title">{t.profileTab.filesSectionTitle}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>{t.profileTab.filesUpdatedBadge}</span>
                        <button
                          type="button"
                          onClick={() =>
                            openPortalUploadModal(
                              filesFilter === 'follow_up_photos'
                                ? 'Follow-up Personal Photos'
                                : STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY
                            )
                          }
                          style={{
                            padding: '6px 14px',
                            borderRadius: '8px',
                            background: '#047857',
                            color: '#FFFFFF',
                            fontSize: '12px',
                            fontWeight: 700,
                            border: 'none',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <span>
                            {filesFilter === 'follow_up_photos'
                              ? t.profileTab.followUpPhotosUploadButton
                              : t.profileTab.btnUploadDocument}
                          </span>
                        </button>
                      </div>
                    </div>
                    
                    <div className="ns-files-tabs" style={{ display: 'inline-flex', flexWrap: 'wrap', background: '#F1F5F9', padding: '4px', borderRadius: '12px', gap: '6px', width: 'fit-content', border: '1.5px solid #E2E8F0' }}>
                      <button
                        type="button"
                        className={`ns-files-tab-btn ${filesFilter === 'diet_plan' ? 'active' : ''}`}
                        onClick={() => setFilesFilter('diet_plan')}
                        style={{
                          padding: '8px 18px',
                          borderRadius: '9px',
                          fontSize: '13.5px',
                          fontWeight: 800,
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          background: filesFilter === 'diet_plan' ? 'var(--ns-forest)' : 'transparent',
                          color: filesFilter === 'diet_plan' ? '#FFFFFF' : '#64748B',
                          fontFamily: 'inherit',
                        }}
                      >
                        {t.profileTab.tabDietPlans}
                      </button>
                      <button
                        type="button"
                        data-testid="tab-files-follow-up-photos"
                        className={`ns-files-tab-btn ${filesFilter === 'follow_up_photos' ? 'active' : ''}`}
                        onClick={() => setFilesFilter('follow_up_photos')}
                        style={{
                          padding: '8px 18px',
                          borderRadius: '9px',
                          fontSize: '13.5px',
                          fontWeight: 800,
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          background: filesFilter === 'follow_up_photos' ? 'var(--ns-forest)' : 'transparent',
                          color: filesFilter === 'follow_up_photos' ? '#FFFFFF' : '#64748B',
                          fontFamily: 'inherit',
                        }}
                      >
                        {t.profileTab.tabFollowUpPhotos}
                      </button>
                      <button
                        type="button"
                        className={`ns-files-tab-btn ${filesFilter === 'other' ? 'active' : ''}`}
                        onClick={() => setFilesFilter('other')}
                        style={{
                          padding: '8px 18px',
                          borderRadius: '9px',
                          fontSize: '13.5px',
                          fontWeight: 800,
                          border: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          background: filesFilter === 'other' ? 'var(--ns-forest)' : 'transparent',
                          color: filesFilter === 'other' ? '#FFFFFF' : '#64748B',
                          fontFamily: 'inherit',
                        }}
                      >
                        {t.profileTab.tabOtherFiles}
                      </button>
                    </div>
                  </div>

                  <div className="files-list" id="erp-clinical-files-container">
                    {filesFilter === 'follow_up_photos' ? (
                      <PortalFollowUpPhotosGallery
                        files={filteredFiles}
                        t={t}
                        onPreview={setPreviewDoc}
                        onUploadPhoto={() => openPortalUploadModal('Follow-up Personal Photos')}
                      />
                    ) : filteredFiles.length > 0 ? (
                      filteredFiles.map((file, idx) => (
                        <div key={file.name || idx} className="file-item-row" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '14px 18px', background: '#F8FAF8', borderRadius: '12px', border: '1px solid #E6EAE7', marginBottom: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 200px' }}>
                            <span style={{ fontSize: '20px', flexShrink: 0 }}>📄</span>
                            <div style={{ minWidth: 0 }}>
                              <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 800, color: 'var(--ns-forest)', wordBreak: 'break-word' }}>{file.file_name}</h4>
                              <span style={{ fontSize: '12px', color: '#64748B' }}>
                                {file.status === 'pending_review'
                                  ? t.profileTab.fileStatusPending
                                  : t.profileTab.fileStatusApproved}{' '}
                                • {file.creation || t.profileTab.recentDateFallback}
                              </span>
                            </div>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                            <a
                              href={file.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="gh-btn-accent-sm"
                              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                            >
                              <span>{t.profileTab.btnDownloadPlan}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => setPreviewDoc({ id: file.name, fileName: file.file_name })}
                              style={{
                                padding: '6px 14px',
                                fontSize: '12.5px',
                                fontWeight: 700,
                                borderRadius: '8px',
                                border: '1.5px solid #CBD5E1',
                                background: '#FFFFFF',
                                color: '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {t.profileTab.followUpPhotosPreviewBtn}
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '20px 24px', background: '#f8fafc', borderRadius: '12px', color: '#64748b', fontSize: '14.5px', fontWeight: 600, textAlign: 'center' }}>
                        {t.profileTab.filesEmptyNotice}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Measurements Table Card */}
                <div className="gh-portal-table-card">
                  <div className="table-header-wrap">
                    <h3 className="card-subtitle" data-ns-i18n="table_measurements_title">{t.profileTab.tableMeasurementsTitle}</h3>
                    <button
                      type="button"
                      onClick={() => setMeasurementModalOpen(true)}
                      className="gh-btn-accent-sm"
                      data-ns-i18n="btn_log_new_measurement"
                    >
                      {t.profileTab.btnLogNewMeasurement}
                    </button>
                  </div>
                  <div className="table-scroll">
                    <table className="gh-table">
                      <thead>
                        <tr>
                          <th data-ns-i18n="th_date">التاريخ</th>
                          <th data-ns-i18n="th_weight">الوزن (كجم)</th>
                          <th>{t.profileTab.thUpperWaist}</th>
                          <th>{t.profileTab.thLowerWaist}</th>
                          <th>{t.profileTab.thBmi}</th>
                          <th data-ns-i18n="th_adherence">الالتزام</th>
                          <th data-ns-i18n="th_notes">ملاحظات الطبيب</th>
                        </tr>
                      </thead>
                      <tbody id="erp-measurements-tbody">
                        {vitalSigns.length > 0 ? (
                          vitalSigns.map((record, index) => {
                            const bmiNumber = record.bmi || (record.weight && record.height ? record.weight / Math.pow(record.height / 100, 2) : 0);
                            return (
                              <tr key={index}>
                                <td>
                                  <strong style={{ fontSize: '13.5px', color: '#1e293b' }}>{formatDateDDMMYYYY(record.date)}</strong>
                                  {record.time && (
                                    <small style={{ color: '#64748b', fontSize: '11.5px', display: 'block', marginTop: '2px' }}>
                                      {record.time}
                                    </small>
                                  )}
                                </td>
                                <td>
                                  <strong style={{ color: 'var(--ns-forest)', fontSize: '16px', fontWeight: 800 }}>
                                    {record.weight}
                                  </strong>
                                </td>
                                <td style={{ fontSize: '14.5px', fontWeight: 700, color: '#334155' }}>
                                  {record.upperWaist || '-'}
                                </td>
                                <td style={{ fontSize: '14.5px', fontWeight: 700, color: '#334155' }}>
                                  {record.lowerWaist || '-'}
                                </td>
                                <td>
                                  <div className="ns-bmi-badge-wrap" title="مؤشر صحي يتطلب تدخلاً علاجياً">
                                    <span
                                      className="ns-bmi-badge"
                                      style={{
                                        background: '#FEE2E2',
                                        color: '#991B1B',
                                        border: '1.5px solid #F87171',
                                        boxShadow: '0 2px 6px rgba(220, 38, 38, 0.15)',
                                      }}
                                    >
                                      <span className="bmi-danger-icon" aria-label="مستوى الخطر">🚨</span>
                                      <strong style={{ fontSize: '14px', fontWeight: 900 }}>
                                        {bmiNumber ? bmiNumber.toFixed(2) : '--'}
                                      </strong>
                                    </span>
                                  </div>
                                </td>
                                <td>
                                  <span style={{ display: 'inline-flex', alignItems: 'center', background: '#DCFCE7', color: '#166534', border: '1px solid #86EFAC', fontSize: '12.5px', fontWeight: 800, padding: '3px 10px', borderRadius: '12px' }}>
                                    {record.adherence || 'مسجل ✓'}
                                  </span>
                                </td>
                                <td style={{ color: '#334155', fontSize: '13.5px', lineHeight: 1.5, fontWeight: 500 }}>
                                  {record.notes || '-'}
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={7} style={{ textAlign: 'center', padding: '24px 16px', color: '#64748b' }}>
                              <strong style={{ display: 'block', fontSize: '14.5px', color: '#1e293b', marginBottom: '4px' }}>
                                {assessmentsCopy.portalEmpty.title}
                              </strong>
                              <span style={{ fontSize: '13px', display: 'block' }}>
                                {assessmentsCopy.portalEmpty.subtitle}
                              </span>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. Encounters & Appointments Card */}
                <div className="gh-portal-table-card" style={{ marginTop: '25px', padding: '24px' }}>
                  <AppointmentsWidget
                    appointments={portalAppointments}
                    encounters={encounters}
                    onBookNew={() => setBookingModalOpen(true)}
                  />
                </div>
              </>
            )}

          </section>

              {/* -------------------------------------------------------------
                   TAB 3: PACKAGES (Clinical Services & Subscriptions)
                   ------------------------------------------------------------- */}
              <section id="tab-packages" className={`gh-portal-tab-content ${activeTab === 'packages' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="packages_tab_title">{t.packagesTab.title}</h2>
                  <p className="section-desc" data-ns-i18n="packages_tab_desc">
                    {t.packagesTab.desc}
                  </p>
                </div>

                {/* Sub-segmented Financial Tabs: Subscriptions vs Receipts */}
                <div className="flex items-center gap-2 mb-6 border-b border-slate-200 pb-3">
                  <button
                    type="button"
                    data-testid="tab-financial-subscriptions"
                    onClick={() => setFinancialSubTab('subscriptions')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                      financialSubTab === 'subscriptions'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t.packagesTab.subscriptionsTabTitle}
                  </button>
                  <button
                    type="button"
                    data-testid="tab-financial-receipts"
                    onClick={() => setFinancialSubTab('receipts')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                      financialSubTab === 'receipts'
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {t.packagesTab.receiptsTabTitle}
                  </button>
                </div>

                {financialSubTab === 'subscriptions' && (
                  <div className="space-y-6">
                    {/* Free Tier Info Banner if on free tier */}
                    {subscriptionTelemetry.tier === 'free' && (
                      <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
                            {t.packagesTab.freeTierBadge}
                          </span>
                          <span className="text-xs text-slate-500 font-bold">
                            {erpCode}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900">{t.packagesTab.freeTierTitle}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{t.packagesTab.freeTierDesc}</p>
                      </div>
                    )}

                    {/* Patient Subscription Telemetry Card — only for subscribed clinical patients (never free/customer accounts) */}
                    {!isCustomerUser && subscriptionTelemetry.tier !== 'free' && (
                      <PatientSubscriptionCard
                        telemetry={subscriptionTelemetry}
                        locale={currentLang === 'en' ? 'en' : 'ar'}
                      />
                    )}

                    {/* Marketing Packages Decoupled Banner (SSOT: Nutrishift-Business-Website) */}
                    <div id="packagesBannerContainer" className="mt-8 mb-4">
                      <MarketingRedirectBanner locale={currentLang === 'en' ? 'en' : 'ar'} />
                    </div>
                  </div>
                )}

                {financialSubTab === 'receipts' && (
                  <div className="gh-portal-table-card" style={{ marginBottom: '30px' }}>
                    <div className="table-header-wrap" style={{ alignItems: 'flex-start' }}>
                      <div>
                        <h3 className="card-subtitle" data-ns-i18n="invoices_card_title" style={{ margin: '0 0 6px 0' }}>
                          {t.packagesTab.invoicesTitle}
                        </h3>
                        <p style={{ color: 'var(--ns-text-muted)', fontSize: '13.5px', margin: 0 }} data-ns-i18n="invoices_card_desc">
                          {t.packagesTab.invoicesDesc}
                        </p>
                      </div>
                      <span className="enc-status-indicator" style={{ fontSize: '13px', fontWeight: 700, color: '#166534', background: '#DCFCE7', padding: '6px 14px', borderRadius: '999px', border: '1px solid #86EFAC', whiteSpace: 'nowrap' }}>
                        {t.packagesTab.invoicesSyncBadge}
                      </span>
                    </div>

                    <div id="erp-invoices-list" style={{ padding: '10px 0' }}>
                      {invoices.length > 0 ? (
                        <div className="table-scroll">
                          <table className="gh-table">
                            <thead>
                              <tr>
                                <th>رقم الفاتورة</th>
                                <th>تاريخ الإصدار</th>
                                <th>الخدمة / الباقة</th>
                                <th>الإجمالي</th>
                                <th>الحالة</th>
                                <th>الإجراء</th>
                              </tr>
                            </thead>
                            <tbody>
                              {invoices.map((inv, idx) => (
                                <tr key={idx}>
                                  <td><strong>{inv.id}</strong></td>
                                  <td>{formatDateDDMMYYYY(inv.date)}</td>
                                  <td>{inv.planName}</td>
                                  <td><strong>{inv.amount}</strong></td>
                                  <td>
                                    <span style={{ background: '#DCFCE7', color: '#166534', padding: '2px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 800 }}>
                                      {inv.status}
                                    </span>
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedInvoice(inv);
                                        setReceiptModalOpen(true);
                                      }}
                                      className="gh-btn-accent-sm"
                                    >
                                      معاينة 📄
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="ns-invoices-empty-card">
                          <div className="ns-empty-icon">🧾</div>
                          <h4 className="ns-empty-title">لا توجد فواتير أو اشتراكات مسجلة حالياً</h4>
                          <p className="ns-empty-desc">
                            عند اشتراكك في إحدى باقات الرعاية الإكلينيكية أو تجديد خطتك، ستظهر هنا جميع فواتيرك الضريبية وإيصالات السداد المعتمدة الصادرة باسمك فور اعتمادها من العيادة مع إمكانية طباعتها وحفظها.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setFinancialSubTab('subscriptions');
                            }}
                            className="gh-btn-accent-sm"
                          >
                            استعراض باقات الرعاية المتاحة ↓
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </section>

              {/* -------------------------------------------------------------
                   TAB 4: PRODUCTS & DIGITAL STORE
                   ------------------------------------------------------------- */}
              <section id="tab-products" className={`gh-portal-tab-content ${activeTab === 'products' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="products_tab_title">{t.productsTab.title}</h2>
                  <p className="section-desc" data-ns-i18n="products_tab_desc">
                    {t.productsTab.desc}
                  </p>
                </div>

                {/* Purchased Library */}
                <div className="purchased-library-section">
                  <h3 className="card-subtitle" data-ns-i18n="purchased_section_title">{t.productsTab.purchasedSectionTitle}</h3>
                  {purchasedProducts && purchasedProducts.length > 0 ? (
                    <div className="purchased-items-grid">
                      {purchasedProducts.map((item) => (
                        <div key={item.id} className="purchased-item-card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <div className="purchased-badge" data-ns-i18n="purchased_badge">
                              {item.accessType === 'subscription_included'
                                ? t.productsTab.accessTypeIncluded
                                : t.productsTab.purchasedBadge}
                            </div>
                            {item.purchaseDate && (
                              <span style={{ fontSize: '8.5px', color: 'var(--ns-text-muted)' }}>
                                {formatDateDDMMYYYY(item.purchaseDate)}
                              </span>
                            )}
                          </div>
                          {item.coverImageUrl && (
                            <div style={{ marginBottom: '10px', borderRadius: '8px', overflow: 'hidden', maxHeight: '140px' }}>
                              {/* eslint-disable-next-line @next/next/no-img-element -- Dynamic ERPNext/external product cover URL */}
                              <img src={item.coverImageUrl} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            </div>
                          )}
                          <h4 className="purchased-title">{item.title}</h4>
                          <p className="purchased-desc">{item.sub || t.productsTab.purchasedDesc}</p>
                          <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' }}>
                            <a
                              href={`/api/portal/library/${encodeURIComponent(item.itemCode)}/access?action=view`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="gh-btn-accent-sm"
                              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                              data-ns-i18n="btn_open_book"
                            >
                              <span>{t.productsTab.openBookBtn}</span>
                            </a>
                            <a
                              href={`/api/portal/library/${encodeURIComponent(item.itemCode)}/access?action=download`}
                              className="gh-btn-secondary-sm"
                              style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                              title={t.productsTab.downloadOfflineBtn}
                            >
                              <span>{t.productsTab.downloadOfflineBtn}</span>
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="purchased-empty-state"
                      style={{
                        padding: '25px 15px',
                        textAlign: 'center',
                        background: 'rgba(28, 59, 43, 0.03)',
                        borderRadius: '16px',
                        border: '1.5px dashed var(--ns-border)',
                        margin: '12px 0',
                      }}
                    >
                      <div style={{ fontSize: '25px', marginBottom: '8px' }}>📚</div>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--ns-forest)', marginBottom: '5px' }}>
                        {t.productsTab.emptyLibraryTitle}
                      </h4>
                      <p style={{ color: 'var(--ns-text-muted)', maxWidth: '480px', margin: '0 auto 15px', lineHeight: 1.6 }}>
                        {t.productsTab.emptyLibraryDesc}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const catalog = document.getElementById('productsGridContainer');
                          if (catalog) catalog.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="gh-btn-accent-sm"
                        style={{ padding: '7px 14px', borderRadius: '8px', cursor: 'pointer' }}
                      >
                        {t.productsTab.browseStoreBtn}
                      </button>
                    </div>
                  )}
                </div>

                {/* Store Catalog (100% ERPNext Dynamic) */}
                <div className="store-catalog-section" data-testid="erpnext-store-catalog">
                  <h3 className="card-subtitle" data-ns-i18n="store_catalog_title">
                    {isEn ? '🛒 Suggested Clinical Guides for Your Journey' : '🛒 أدلة إكلينيكية مقترحة لرحلتك'}
                  </h3>
                  {storeProducts.length > 0 ? (
                    <div className="store-items-grid" id="productsGridContainer">
                      {storeProducts.map((prod) => {
                        const curPrices = (prod.prices && prod.prices[activeCurrency])
                          || (prod.prices && prod.prices.SAR)
                          || (prod.prices && prod.prices.EGP)
                          || (prod.prices && Object.values(prod.prices)[0]);

                        if (!curPrices) return null;

                        return (
                          <div key={prod.id} className={`store-item-card ${prod.bestseller ? 'featured-guide' : ''}`}>
                            <div className="store-tag-row">
                              <div className="store-badge-group">
                                <span className="store-type-badge">{prod.type}</span>
                                {prod.bestseller && (
                                  <span className="store-bestseller-pill">{t.productsTab.bestsellerBadge}</span>
                                )}
                              </div>
                              {curPrices.save ? <span className="store-sale-pill">{curPrices.save}</span> : null}
                            </div>

                            <h4 className="store-item-title">
                              <a href={prod.officialUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>
                                {prod.title}
                              </a>
                            </h4>
                            <p className="store-item-sub">{prod.sub}</p>

                            {prod.highlights && prod.highlights.length > 0 && (
                              <div className="store-highlights-box">
                                <ul className="store-highlights-list">
                                  {prod.highlights.map((h, hidx) => (
                                    <li key={hidx}>
                                      <span className="check-icon">✓</span>
                                      <span>{h}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="store-price-container">
                              <div className="store-price-current">{curPrices.current}</div>
                              {curPrices.original && curPrices.original !== curPrices.current ? (
                                <div className="store-price-original">{curPrices.original}</div>
                              ) : null}
                              {curPrices.save ? <span className="store-discount-save">{curPrices.save}</span> : null}
                            </div>

                            <div className="store-card-actions">
                              <a href={prod.officialUrl} target="_blank" rel="noopener noreferrer" className="store-item-btn">
                                <span>{t.productsTab.viewDetailsBtn}</span>
                              </a>
                              <a
                                href={`https://wa.me/nutrishift?text=${encodeURIComponent(prod.waText)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="store-item-wa-btn"
                              >
                                <span>{t.productsTab.chatOrderBtn}</span>
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      id="productsGridContainer"
                      data-testid="erpnext-store-empty"
                      className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-3"
                    >
                      <div className="text-3xl">📘</div>
                      <h4 className="text-base font-bold text-slate-900">
                        {isEn ? 'No additional store products available right now' : 'لا توجد أدلة إضافية متاحة حالياً في المتجر'}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                        {isEn
                          ? 'Products sync directly from ERPNext. You can also explore free clinical guides on our editorial hub.'
                          : 'يتم عرض الأدلة والمنتجات مباشرة من نظام العيادة (ERPNext). يمكنك أيضاً تصفح الأدلة المجانية عبر الموسوعة الطبية.'}
                      </p>
                      <a
                        href={ghostFreeGuidesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1C3B2B] hover:bg-[#142c1f] !text-white text-xs font-bold transition-colors"
                        style={{ color: '#FFFFFF', textDecoration: 'none' }}
                      >
                        <span>{t.topicsTab.ghostGuidesCta}</span>
                      </a>
                    </div>
                  )}
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 5: TOPICS & ARTICLES (Direct Link to Ghost CMS Hub)
                   ------------------------------------------------------------- */}
              <section id="tab-topics" className={`gh-portal-tab-content ${activeTab === 'topics' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="topics_tab_title">{t.topicsTab.title}</h2>
                  <p className="section-desc" data-ns-i18n="topics_tab_desc">
                    {t.topicsTab.desc}
                  </p>
                </div>

                <div
                  data-testid="ghost-cms-topics-hub"
                  className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C3B2B] via-[#163023] to-[#0D1F16] p-6 sm:p-10 shadow-xl border border-emerald-800/40"
                >
                  <div className="relative z-10 max-w-3xl space-y-5">
                    <div className="inline-flex items-center gap-2 bg-[#C59B48]/20 border border-[#C59B48]/40 px-3.5 py-1 rounded-full text-xs font-bold text-[#E5C378]">
                      <span>{t.topicsTab.ghostHubBadge}</span>
                    </div>

                    <h3
                      className="text-2xl sm:text-3xl font-black !text-white leading-snug"
                      style={{ color: '#FFFFFF' }}
                    >
                      {t.topicsTab.articlesTitle}
                    </h3>

                    <p className="text-sm sm:text-base text-emerald-50/90 leading-relaxed max-w-2xl">
                      {t.topicsTab.ghostHubDesc}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <a
                        href={ghostTopicsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="ghost-cms-topics-link"
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#C59B48] to-[#b3883b] hover:from-[#d4a852] hover:to-[#c59b48] text-slate-950 font-black text-sm shadow-lg transition-all"
                        style={{ textDecoration: 'none' }}
                      >
                        <span>{t.topicsTab.ghostTopicsCta}</span>
                      </a>

                      <a
                        href={ghostArticlesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="ghost-cms-articles-link"
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/25 !text-white font-bold text-sm transition-all"
                        style={{ color: '#FFFFFF', textDecoration: 'none' }}
                      >
                        <span>{t.topicsTab.ghostArticlesCta}</span>
                      </a>

                      <a
                        href={ghostFreeGuidesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="ghost-cms-guides-link"
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-[#C59B48]/40 text-[#E5C378] font-bold text-sm transition-all"
                        style={{ textDecoration: 'none' }}
                      >
                        <span>{t.topicsTab.ghostGuidesCta}</span>
                      </a>
                    </div>
                  </div>
                </div>

              </section>

              {/* -------------------------------------------------------------
                   TAB 6: DIRECT CLINIC CONTACT
                   ------------------------------------------------------------- */}
              <section id="tab-contact" className={`gh-portal-tab-content ${activeTab === 'contact' ? 'active' : ''}`}>
                <div className="section-title-wrap">
                  <h2 className="section-title" data-ns-i18n="contact_tab_title">{t.contactTab.title}</h2>
                  <p className="section-desc" data-ns-i18n="contact_tab_desc">
                    {t.contactTab.desc}
                  </p>
                </div>

                <div className="gh-contact-container">
                  <div className="contact-channels-grid">
                    
                    {/* 1. Direct Clinic WhatsApp */}
                    <a
                      href="https://wa.me/nutrishift?text=مرحباً%20دكتور،%20أنا%20مشترك%20في%20بوابة%20نيوتري%20شيفت%20وأحتاج%20استشارة%20بخصوص%20خطتي"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-channel-card whatsapp"
                      id="erp-whatsapp-channel"
                    >
                      <div className="channel-icon-wrap whatsapp">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.312.045-.694.072-2.148-.535-1.748-.73-2.888-2.518-2.977-2.637-.088-.119-.718-.956-.718-1.822 0-.866.452-1.292.613-1.468.161-.176.353-.221.47-.221.118 0 .236.001.339.006.109.005.253-.041.396.3.144.341.488 1.189.531 1.277.043.088.072.191.014.307-.059.117-.088.191-.176.294-.088.103-.186.23-.266.309-.088.088-.18.184-.078.36.103.176.459.756 1.085 1.314.805.717 1.483.939 1.692 1.042.209.103.332.088.455-.054.123-.143.528-.616.67-.827.142-.211.285-.176.476-.103.191.074 1.21.571 1.417.674.207.103.345.154.396.242.051.088.051.512-.093.917zM12 2C6.477 2 2 6.477 2 12c0 1.891.524 3.66 1.434 5.176L2 22l4.957-1.397C8.423 21.493 10.155 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2z" />
                        </svg>
                      </div>
                      <div className="channel-info">
                        <h3 className="channel-title" data-ns-i18n="channel_wa_title">{t.contactTab.waTitle}</h3>
                        <div className="channel-handle" dir="ltr">@nutrishift</div>
                        <p className="channel-desc" data-ns-i18n="channel_wa_desc">{t.contactTab.waDesc}</p>
                      </div>
                      <div className="channel-arrow">←</div>
                    </a>

                    {/* 2. Clinic Telegram & Automated Assistant */}
                    <a
                      href="https://t.me/nutrishift_bot"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-channel-card telegram"
                    >
                      <div className="channel-icon-wrap telegram">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.19-.08-.05-.19-.02-.27 0-.12.03-1.99 1.27-5.62 3.72-.53.36-1.01.54-1.44.53-.47-.01-1.38-.27-2.06-.49-.83-.27-1.49-.42-1.43-.88.03-.24.38-.49 1.03-.75 4.04-1.76 6.74-2.92 8.09-3.48 3.85-1.6 4.65-1.88 5.17-1.89.11 0 .37.03.54.17.14.12.18.28.2.45-.02.07-.02.13-.03.2z" />
                        </svg>
                      </div>
                      <div className="channel-info">
                        <h3 className="channel-title" data-ns-i18n="channel_tg_title">{t.contactTab.tgTitle}</h3>
                        <div className="channel-handle" dir="ltr">@nutrishift_bot</div>
                        <p className="channel-desc" data-ns-i18n="channel_tg_desc">{t.contactTab.tgDesc}</p>
                      </div>
                      <div className="channel-arrow">←</div>
                    </a>

                    {/* 3. Clinic Support Email */}
                    <a href="mailto:support@nutri-shift.com" className="contact-channel-card email">
                      <div className="channel-icon-wrap email">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="2" y="4" width="20" height="16" rx="3" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      </div>
                      <div className="channel-info">
                        <h3 className="channel-title" data-ns-i18n="channel_mail_title">{t.contactTab.mailTitle}</h3>
                        <div className="channel-handle" dir="ltr">support@nutri-shift.com</div>
                        <p className="channel-desc" data-ns-i18n="channel_mail_desc">{t.contactTab.mailDesc}</p>
                      </div>
                      <div className="channel-arrow">←</div>
                    </a>

                  </div>

                  {/* Working Hours Card */}
                  <div className="clinic-hours-box">
                    <div className="hours-icon-wrap">
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                    <div className="hours-info">
                      <h4 className="hours-title" data-ns-i18n="hours_box_title">{t.contactTab.hoursTitle}</h4>
                      <p className="hours-text" data-ns-i18n="hours_box_desc">{t.contactTab.hoursDesc}</p>
                    </div>
                  </div>
                </div>

              </section>

            </div>
          </div>
        </div>

      </main>

      {/* 3. Footer */}
      <Footer onTabChange={handleTabChange} currentLang={currentLang} />

      {/* 4. Modals */}
      <MeasurementModal
        isOpen={measurementModalOpen}
        onClose={() => setMeasurementModalOpen(false)}
        defaultHeight={latestVital?.height || 172}
        onSuccess={() => {
          setMeasurementModalOpen(false);
          window.location.reload();
        }}
      />

      <NutriAuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
      />

      <InvoiceReceiptModal
        isOpen={receiptModalOpen}
        invoice={selectedInvoice}
        onClose={() => {
          setReceiptModalOpen(false);
          setSelectedInvoice(null);
        }}
      />

      <AppointmentBookingModal
        isOpen={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        onBooked={(newApt) => {
          setPortalAppointments(prev => [newApt, ...prev]);
        }}
      />
      <DocumentPreviewDialog
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        document={previewDoc}
        allowDownload={false}
        locale={portalProfileLocale}
      />

      <PatientUploadDocumentModal
        isOpen={uploadDocModalOpen}
        onClose={() => setUploadDocModalOpen(false)}
        initialCategory={uploadDocInitialCategory}
        onUploaded={(doc) => {
          const item = mapClinicalDocumentToPortalItem(doc);
          setUploadedPortalFiles((prev) => [item, ...prev.filter((f) => f.name !== item.name)]);
          setFilesFilter(item.category);
          router.refresh();
        }}
        onSuccess={() => {
          router.refresh();
        }}
      />

      <ApplyAsPatientDialog
        isOpen={isApplyPatientOpen}
        onClose={() => setIsApplyPatientOpen(false)}
        customerId={resolvedCustomerId || 'PENDING_CUSTOMER'}
        defaultName={sessionUser?.name || ''}
        defaultEmail={sessionUser?.email || ''}
        onSuccess={() => {
          setIsApplyPatientOpen(false);
          window.location.reload();
        }}
      />

      <ProfileEditModal
        isOpen={profileEditModalOpen}
        onClose={() => setProfileEditModalOpen(false)}
        snapshot={activePortalSnapshot}
        onSuccess={(updated) => {
          setSavedPortalSnapshot(updated);
          setProfileSavedNotice(portalProfileCopy.editModal.successToast);
          router.refresh();
        }}
      />

      <ChangePasswordModal
        isOpen={changePasswordModalOpen}
        onClose={() => setChangePasswordModalOpen(false)}
        email={activePortalSnapshot.email}
        fullName={activePortalSnapshot.fullName}
      />
    </>
  );
}
