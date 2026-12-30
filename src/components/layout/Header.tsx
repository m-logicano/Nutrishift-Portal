'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useLocale } from '@/lib/i18n/LocaleContext';
import type { SupportedLocale } from '@/lib/i18n/types';
import { buildWhatsAppUrl, resolveClinicWhatsapp } from '@/lib/whatsapp/url-builder';
import {
  renderPortalInboundTemplate,
  type SerializedPortalTemplatesMap,
} from '@/lib/templates/render-client';
import { WHATSAPP_CONFIG } from '@/config/communications';
import { isStaffRoleId } from '@/config/permissions';

interface HeaderProps {
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    kind?: string | null;
  } | null;
  erpCode?: string;
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  currentLang?: string;
  onLangChange?: (lang: string) => void;
  onOpenAuthModal?: (tab: 'signin' | 'signup') => void;
  onOpenMeasurementModal?: () => void;
  onSignOut?: () => void;
  clinicWhatsapp?: string;
  portalTemplates?: SerializedPortalTemplatesMap;
}

const NS_LOCALE_LABELS: Record<string, string> = {
  sa: '🇸🇦 السعودية (SAR)',
  eg: '🇪🇬 مصر (EGP)',
  ae: '🇦🇪 الإمارات (AED)',
  ar: '🌐 العربية (دول أخرى - USD)',
  en: '🇬🇧 English (USD)',
};

const NS_LOCALE_COMPACT_LABELS: Record<string, string> = {
  sa: '🇸🇦 KSA',
  eg: '🇪🇬 EGY',
  ae: '🇦🇪 UAE',
  ar: '🌐 AR',
  en: '🇬🇧 EN',
};

const NS_DRAWER_LANG_LABELS: Record<string, string> = {
  sa: '🇸🇦 السعودية',
  eg: '🇪🇬 مصر',
  ae: '🇦🇪 الإمارات',
  ar: '🌐 العربية',
  en: '🇬🇧 English',
};

export function Header({
  user,
  erpCode = '--',
  activeTab: propActiveTab,
  onTabChange,
  currentLang: propCurrentLang,
  onLangChange,
  onOpenAuthModal,
  onOpenMeasurementModal,
  onSignOut,
  clinicWhatsapp,
  portalTemplates,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { locale, setLocale, t } = useLocale();
  const currentLang = propCurrentLang || locale;

  let activeTab = propActiveTab;
  if (!activeTab && pathname) {
    if (pathname.includes('/dashboard')) activeTab = 'hub';
    else if (pathname.includes('/measurements')) activeTab = 'profile';
    else if (pathname.includes('/packages')) activeTab = 'packages';
    else if (pathname.includes('/products')) activeTab = 'products';
    else if (pathname.includes('/topics')) activeTab = 'topics';
    else if (pathname.includes('/contact')) activeTab = 'contact';
    else if (pathname.includes('/settings')) activeTab = 'settings';
    else if (pathname.includes('/appointments')) activeTab = 'appointments';
    else if (pathname.includes('/diet-plan')) activeTab = 'diet-plan';
    else if (pathname.includes('/ai-consult')) activeTab = 'ai-consult';
    else activeTab = 'hub';
  }

  const tabRouteMap: Record<string, string> = {
    hub: '/dashboard',
    profile: '/measurements',
    packages: '/packages',
    products: '/products',
    topics: '/topics',
    contact: '/contact',
    settings: '/settings',
    appointments: '/appointments',
    'diet-plan': '/diet-plan',
    'ai-consult': '/ai-consult',
  };

  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
    }
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  // Close drawer on ESC
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handlePillClick = (tabId: string) => {
    if (onTabChange) {
      onTabChange(tabId);
    } else {
      const target = tabRouteMap[tabId] || '/dashboard';
      router.push(target);
    }
  };

  const handleDrawerNavClick = (tabId: string) => {
    if (onTabChange) {
      onTabChange(tabId);
    } else {
      const target = tabRouteMap[tabId] || '/dashboard';
      router.push(target);
    }
    setTimeout(() => {
      setMobileDrawerOpen(false);
    }, 180);
  };

  const handleSelectLang = (lang: string) => {
    setLocale(lang as SupportedLocale);
    if (onLangChange) {
      onLangChange(lang);
    }
    setLangDropdownOpen(false);
  };

  const handleOpenAuth = (tab: 'signin' | 'signup') => {
    if (onOpenAuthModal) {
      onOpenAuthModal(tab);
    } else {
      router.push('/login');
    }
  };

  const handleOpenMeasurement = () => {
    if (onOpenMeasurementModal) {
      onOpenMeasurementModal();
    } else {
      router.push('/measurements');
    }
  };

  const handleSignOut = () => {
    if (onSignOut) {
      onSignOut();
    } else {
      router.push('/api/auth/signout');
    }
  };

  return (
    <>
      {/* 1. Header Navigation Bar */}
      <header id="gh-navigation" className="gh-navigation gh-ns-header gh-outer">
        <div className="gh-navigation-inner gh-inner gh-ns-nav-inner">
          
          {/* Brand Logo & Title */}
          <div className="gh-navigation-brand gh-ns-brand">
            <button
              type="button"
              className="gh-ns-brand-link"
              onClick={() => handlePillClick('hub')}
              style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'inherit' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- Static brand logo with client-side onError fallback */}
              <img
                src="/assets/images/logo_Nutri-General_smooth_lines.jpg"
                alt="Nutri-Shift"
                className="gh-ns-brand-logo"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = 'https://placehold.co/100x100/1C3B2B/C59B48?text=NS';
                }}
              />
              <div className="gh-ns-brand-info">
                <span className="gh-ns-brand-title" data-ns-i18n="brand_title">
                  نيوتري شيفت
                </span>
                <span className="gh-ns-brand-tagline" data-ns-i18n="brand_tagline">
                  {t.sidebar.brandTagline}
                </span>
              </div>
            </button>

            <button
              className="gh-burger gh-icon-button"
              aria-label="Menu"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              type="button"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" viewBox="0 0 256 256">
                <path d="M224,128a8,8,0,0,1-8,8H40a8,8,0,0,1,0-16H216A8,8,0,0,1,224,128ZM40,72H216a8,8,0,0,0,0-16H40a8,8,0,0,0,0,16ZM216,184H40a8,8,0,0,0,0,16H216a8,8,0,0,0,0-16Z" />
              </svg>
            </button>
          </div>

          {/* Desktop Segmented Navigation Bar */}
          <nav className="gh-ns-nav-segmented" aria-label={t.sidebar.hub}>
            <button
              type="button"
              className={`gh-ns-pill-link ${activeTab === 'hub' ? 'active' : ''}`}
              data-nav-target="hub"
              onClick={() => handlePillClick('hub')}
            >
              <span className="pill-icon">📊</span>
              <span className="pill-text" data-ns-i18n="nav_hub">{t.sidebar.hub}</span>
            </button>

            <button
              type="button"
              className={`gh-ns-pill-link ${activeTab === 'profile' ? 'active' : ''}`}
              data-nav-target="profile"
              onClick={() => handlePillClick('profile')}
            >
              <span className="pill-icon">📁</span>
              <span className="pill-text" data-ns-i18n="nav_profile">{t.sidebar.profile}</span>
            </button>

            <button
              type="button"
              className={`gh-ns-pill-link ${activeTab === 'packages' ? 'active' : ''}`}
              data-nav-target="packages"
              onClick={() => handlePillClick('packages')}
            >
              <span className="pill-icon">🩺</span>
              <span className="pill-text" data-ns-i18n="nav_packages">{t.sidebar.packages}</span>
            </button>

            <button
              type="button"
              className={`gh-ns-pill-link ${activeTab === 'products' ? 'active' : ''}`}
              data-nav-target="products"
              onClick={() => handlePillClick('products')}
            >
              <span className="pill-icon">📚</span>
              <span className="pill-text" data-ns-i18n="nav_products">{t.sidebar.products}</span>
            </button>

            <button
              type="button"
              className={`gh-ns-pill-link ${activeTab === 'topics' ? 'active' : ''}`}
              data-nav-target="topics"
              onClick={() => handlePillClick('topics')}
            >
              <span className="pill-icon">📖</span>
              <span className="pill-text" data-ns-i18n="nav_topics">{t.sidebar.topics}</span>
            </button>

            <button
              type="button"
              className={`gh-ns-pill-link ${activeTab === 'contact' ? 'active' : ''}`}
              data-nav-target="contact"
              onClick={() => handlePillClick('contact')}
            >
              <span className="pill-icon" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                  <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                </svg>
              </span>
              <span className="pill-text" data-ns-i18n="nav_contact">{t.sidebar.contact}</span>
            </button>
          </nav>

          {/* Actions: Language & Auth */}
          <div className="gh-navigation-actions gh-ns-nav-actions">
            
            {/* Language Dropdown */}
            <div className={`nutridigi-lang-dropdown ${langDropdownOpen ? 'open' : ''}`} id="lang-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="lang-dropdown-btn"
                id="lang-dropdown-btn"
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                aria-haspopup="true"
                aria-expanded={langDropdownOpen ? 'true' : 'false'}
                title={NS_LOCALE_LABELS[currentLang] || NS_LOCALE_LABELS.sa}
              >
                <svg className="lang-globe-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <span className="lang-current-label" id="current-lang-text">
                  {NS_LOCALE_COMPACT_LABELS[currentLang] || NS_LOCALE_COMPACT_LABELS.sa}
                </span>
                <svg className="lang-arrow-icon" viewBox="0 0 20 20" width="12" height="12" fill="currentColor">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>

              <div className="lang-dropdown-menu" id="lang-dropdown-menu">
                {Object.keys(NS_LOCALE_LABELS).map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    className={`lang-menu-item ${currentLang === loc ? 'active' : ''}`}
                    id={`opt-lang-${loc}`}
                    onClick={() => handleSelectLang(loc)}
                    title={NS_LOCALE_LABELS[loc]}
                  >
                    <span className="lang-name">{NS_LOCALE_LABELS[loc]}</span>
                    <span className="lang-check" id={`check-lang-${loc}`} style={{ display: currentLang === loc ? 'inline' : 'none' }}>✓</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Auth Actions Box */}
            <div className="gh-navigation-members gh-ns-members-box">
              {!user ? (
                /* Guest State: Vertical Capsule */
                <div className="gh-ns-auth-capsule-vertical">
                  <button
                    type="button"
                    className="gh-ns-auth-v-link signin"
                    data-ns-i18n="auth_signin"
                    onClick={() => handleOpenAuth('signin')}
                  >
                    {t.sidebar.signIn}
                  </button>
                  <button
                    type="button"
                    className="gh-ns-auth-v-link signup"
                    data-ns-i18n="auth_signup"
                    onClick={() => handleOpenAuth('signup')}
                  >
                    {t.sidebar.openAccount}
                  </button>
                </div>
              ) : (
                /* Logged-In Member State: Pill + Signout */
                <div className="gh-ns-member-actions-group">
                  {(isStaffRoleId(user.role) || user.kind === 'staff') && (
                    <Link
                      href="/admin/dashboard"
                      className="gh-ns-admin-switch-btn"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: '#0f172a',
                        color: '#34d399',
                        border: '1.5px solid #059669',
                        padding: '6px 12px',
                        borderRadius: '10px',
                        fontSize: '12px',
                        fontWeight: '700',
                        textDecoration: 'none',
                        boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      <span>🛡️ لوحة الإدارة</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    className="gh-ns-account-pill"
                    onClick={() => handlePillClick('profile')}
                    title={locale === 'en' ? 'Manage Account' : 'إدارة حسابي'}
                    data-ns-i18n-title="auth_manage"
                    style={{ background: 'none', border: '1.5px solid #D8DFDA', cursor: 'pointer' }}
                  >
                    <div className="gh-ns-account-avatar">
                      {user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- External OAuth avatar URL across arbitrary providers
                        <img src={user.image} alt={user.name || 'Member'} />
                      ) : (
                        <span>👤</span>
                      )}
                    </div>
                    <div className="gh-ns-account-meta">
                      <span className="gh-ns-account-greeting" data-ns-i18n="auth_greeting">{t.sidebar.hello}</span>
                      <span className="gh-ns-account-name">{user.name || user.email || (locale === 'en' ? 'Member' : 'المشترك')}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="gh-ns-header-signout-btn"
                    title="تسجيل الخروج"
                    data-ns-i18n-title="auth_signout"
                  >
                    <svg className="gh-ns-signout-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span className="gh-ns-signout-label" data-ns-i18n="auth_signout">{t.sidebar.signOut}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Menu Trigger Button (< 1080px) */}
            <button
              type="button"
              className={`ns-mobile-menu-trigger ${mobileDrawerOpen ? 'is-active' : ''}`}
              id="nsMobileMenuTrigger"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              aria-label="قائمة البوابة"
              aria-expanded={mobileDrawerOpen ? 'true' : 'false'}
              aria-controls="nsMobileDrawer"
            >
              <span className="ns-burger-lines">
                <span className="ns-burger-bar" />
                <span className="ns-burger-bar" />
                <span className="ns-burger-bar" />
              </span>
              <span className="ns-mobile-trigger-text" data-ns-i18n="mobile_menu_label">{locale === 'en' ? 'Menu' : 'القائمة'}</span>
            </button>

          </div>

        </div>
      </header>

      {/* 2. Floating App Bottom Navigation Dock (< 1080px) */}
      <div className="ns-mobile-dock" id="nsMobileDock" aria-label="التنقل السريع للهاتف">
        <div className="ns-mobile-dock-inner">
          <button
            type="button"
            className={`ns-dock-item ${activeTab === 'hub' ? 'active' : ''}`}
            data-nav-target="hub"
            onClick={() => handlePillClick('hub')}
          >
            <span className="ns-dock-icon">📊</span>
            <span className="ns-dock-label" data-ns-i18n="mobile_dock_hub">{t.sidebar.hub}</span>
          </button>

          <button
            type="button"
            className={`ns-dock-item ${activeTab === 'profile' ? 'active' : ''}`}
            data-nav-target="profile"
            onClick={() => handlePillClick('profile')}
          >
            <span className="ns-dock-icon">📁</span>
            <span className="ns-dock-label" data-ns-i18n="mobile_dock_profile">{t.sidebar.profile}</span>
          </button>

          <button
            type="button"
            className={`ns-dock-item ${activeTab === 'packages' ? 'active' : ''}`}
            data-nav-target="packages"
            onClick={() => handlePillClick('packages')}
          >
            <span className="ns-dock-icon">🩺</span>
            <span className="ns-dock-label" data-ns-i18n="mobile_dock_packages">{t.sidebar.packages}</span>
          </button>

          <button
            type="button"
            className={`ns-dock-item ${activeTab === 'products' ? 'active' : ''}`}
            data-nav-target="products"
            onClick={() => handlePillClick('products')}
          >
            <span className="ns-dock-icon">📚</span>
            <span className="ns-dock-label" data-ns-i18n="mobile_dock_products">{t.sidebar.products}</span>
          </button>

          <button
            type="button"
            className="ns-dock-item ns-dock-more-btn"
            onClick={() => setMobileDrawerOpen(true)}
          >
            <span className="ns-dock-icon">✨</span>
            <span className="ns-dock-label" data-ns-i18n="mobile_dock_more">{locale === 'en' ? 'More' : 'المزيد'}</span>
          </button>
        </div>
      </div>

      {/* 3. Mobile Drawer Backdrop & Aside (< 1080px) */}
      <div
        className={`ns-mobile-drawer-backdrop ${mobileDrawerOpen ? 'is-open' : ''}`}
        id="nsDrawerBackdrop"
        onClick={() => setMobileDrawerOpen(false)}
      />
      
      <aside
        className={`ns-mobile-drawer ${mobileDrawerOpen ? 'is-open' : ''}`}
        id="nsMobileDrawer"
        aria-hidden={mobileDrawerOpen ? 'false' : 'true'}
        role="dialog"
        aria-modal="true"
      >
        {/* Drag Handle & Header */}
        <div className="ns-drawer-top-bar">
          <div className="ns-drawer-handle-bar" />
          <div className="ns-drawer-header-row">
            <div className="ns-drawer-title-group">
              <span className="ns-drawer-badge">🏥 NutriShift Care</span>
              <h3 className="ns-drawer-title" data-ns-i18n="drawer_title">
                {locale === 'en' ? 'NutriShift Medical Portal' : 'بوابة نيوتري شيفت الطبية'}
              </h3>
            </div>
            <button
              type="button"
              className="ns-drawer-close-btn"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label={locale === 'en' ? 'Close' : 'إغلاق'}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="ns-drawer-body">
          
          {/* Patient Card */}
          <div className="ns-drawer-patient-card">
            <div className="ns-drawer-patient-avatar">
              {user?.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- External OAuth avatar URL across arbitrary providers
                <img src={user.image} alt={user.name || 'Member'} />
              ) : (
                <span>👤</span>
              )}
            </div>
            <div className="ns-drawer-patient-meta">
              <div className="ns-drawer-patient-name" id="drawer-patient-name">
                {user?.name || user?.email || (locale === 'en' ? 'Member (Preview)' : 'المشترك (معاينة)')}
              </div>
              <div className="ns-drawer-patient-sub">
                <span className="ns-erp-tag" id="drawer-erp-code">
                  ERP: {erpCode}
                </span>
                <span className="ns-plan-tag" data-ns-i18n="sub_status_active">{t.sidebar.activeMember}</span>
              </div>
            </div>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="ns-drawer-patient-signout"
                title="تسجيل الخروج"
                data-ns-i18n-title="auth_signout"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            )}
          </div>

          {/* Quick Action Vitals CTA */}
          <button
            type="button"
            className="ns-drawer-action-btn"
            onClick={() => {
              setMobileDrawerOpen(false);
              handleOpenMeasurement();
            }}
          >
            <span className="ns-action-text" data-ns-i18n="drawer_quick_vitals">
              ⚖️ تسجيل وتحديث القياسات الأسبوعية
            </span>
            <span className="ns-action-arrow">←</span>
          </button>

          {/* 2-Column Grid */}
          <div className="ns-drawer-nav-grid">
            
            <button
              type="button"
              className={`ns-drawer-nav-card ${activeTab === 'hub' ? 'active' : ''}`}
              data-nav-target="hub"
              onClick={() => handleDrawerNavClick('hub')}
            >
              <div className="ns-card-icon-wrap" style={{ background: 'rgba(28, 59, 43, 0.1)', color: '#1C3B2B' }}>📊</div>
              <div className="ns-card-text">
                <div className="ns-card-title" data-ns-i18n="nav_hub">{t.sidebar.hub}</div>
                <div className="ns-card-desc" data-ns-i18n="drawer_hub_sub">
                  {locale === 'en' ? 'Overview & Compliance' : 'الملخص ومؤشرات الالتزام'}
                </div>
              </div>
              <span className="ns-card-indicator">✓</span>
            </button>

            <button
              type="button"
              className={`ns-drawer-nav-card ${activeTab === 'profile' ? 'active' : ''}`}
              data-nav-target="profile"
              onClick={() => handleDrawerNavClick('profile')}
            >
              <div className="ns-card-icon-wrap" style={{ background: 'rgba(197, 155, 72, 0.15)', color: '#9A7326' }}>📁</div>
              <div className="ns-card-text">
                <div className="ns-card-title" data-ns-i18n="nav_profile">{t.sidebar.profile}</div>
                <div className="ns-card-desc" data-ns-i18n="drawer_profile_sub">
                  {locale === 'en' ? 'Vitals & Lab Records' : 'التحاليل وسجل القياسات'}
                </div>
              </div>
              <span className="ns-card-indicator">✓</span>
            </button>

            <button
              type="button"
              className={`ns-drawer-nav-card ${activeTab === 'packages' ? 'active' : ''}`}
              data-nav-target="packages"
              onClick={() => handleDrawerNavClick('packages')}
            >
              <div className="ns-card-icon-wrap" style={{ background: 'rgba(96, 108, 56, 0.15)', color: '#606C38' }}>🩺</div>
              <div className="ns-card-text">
                <div className="ns-card-title" data-ns-i18n="nav_packages">{t.sidebar.packages}</div>
                <div className="ns-card-desc" data-ns-i18n="drawer_packages_sub">
                  {locale === 'en' ? 'Appointments & Subscriptions' : 'إدارة المواعيد والاشتراكات'}
                </div>
              </div>
              <span className="ns-card-indicator">✓</span>
            </button>

            <button
              type="button"
              className={`ns-drawer-nav-card ${activeTab === 'products' ? 'active' : ''}`}
              data-nav-target="products"
              onClick={() => handleDrawerNavClick('products')}
            >
              <div className="ns-card-icon-wrap" style={{ background: 'rgba(221, 161, 94, 0.15)', color: '#B37424' }}>📚</div>
              <div className="ns-card-text">
                <div className="ns-card-title" data-ns-i18n="nav_products">{t.sidebar.products}</div>
                <div className="ns-card-desc" data-ns-i18n="drawer_products_sub">
                  {locale === 'en' ? 'Books & Digital Tools' : 'الكتب والأدوات الرقمية'}
                </div>
              </div>
              <span className="ns-card-indicator">✓</span>
            </button>

            <button
              type="button"
              className={`ns-drawer-nav-card ${activeTab === 'topics' ? 'active' : ''}`}
              data-nav-target="topics"
              onClick={() => handleDrawerNavClick('topics')}
            >
              <div className="ns-card-icon-wrap" style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#2563EB' }}>📖</div>
              <div className="ns-card-text">
                <div className="ns-card-title" data-ns-i18n="nav_topics">{t.sidebar.topics}</div>
                <div className="ns-card-desc" data-ns-i18n="drawer_topics_sub">
                  {locale === 'en' ? 'Clinical Articles & Media' : 'المقالات ومكتبة الفيديو'}
                </div>
              </div>
              <span className="ns-card-indicator">✓</span>
            </button>

            <button
              type="button"
              className={`ns-drawer-nav-card ${activeTab === 'contact' ? 'active' : ''}`}
              data-nav-target="contact"
              onClick={() => handleDrawerNavClick('contact')}
            >
              <div className="ns-card-icon-wrap" style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#16A34A' }}>💬</div>
              <div className="ns-card-text">
                <div className="ns-card-title" data-ns-i18n="nav_contact">{t.sidebar.contact}</div>
                <div className="ns-card-desc" data-ns-i18n="drawer_contact_sub">
                  {locale === 'en' ? 'Direct Physician Messaging' : 'مراسلة الأطباء المباشرة'}
                </div>
              </div>
              <span className="ns-card-indicator">✓</span>
            </button>

          </div>

          {/* Direct Support Box */}
          <div className="ns-drawer-support-box">
            <div className="ns-support-label" data-ns-i18n="footer_col_contact">قنوات التواصل الإكلينيكي المباشر:</div>
            <div className="ns-support-links">
              <a
                href={
                  buildWhatsAppUrl(
                    resolveClinicWhatsapp(clinicWhatsapp),
                    renderPortalInboundTemplate(
                      portalTemplates,
                      'portal.support_wa',
                      currentLang === 'en' ? 'en' : 'ar'
                    ) ?? undefined
                  ) || `https://wa.me/${WHATSAPP_CONFIG.defaultClinicWhatsapp}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="ns-support-btn wa"
              >
                <span>🟢</span>
                <span data-ns-i18n="drawer_support_wa">واتساب العيادات</span>
              </a>
              <a href="https://t.me/nutrishift_bot" target="_blank" rel="noopener noreferrer" className="ns-support-btn tg">
                <span>✈️</span>
                <span data-ns-i18n="drawer_support_tg">بوت المتابعة</span>
              </a>
            </div>
          </div>

          {/* Drawer Footer Actions */}
          <div className="ns-drawer-footer-actions">
            <div className="ns-drawer-lang-toggle" style={{ flexWrap: 'wrap', gap: '4px' }}>
              {Object.keys(NS_DRAWER_LANG_LABELS).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`ns-drawer-lang-btn ${currentLang === loc ? 'active' : ''}`}
                  id={`drawer-lang-${loc}`}
                  onClick={() => handleSelectLang(loc)}
                >
                  {NS_DRAWER_LANG_LABELS[loc]}
                </button>
              ))}
            </div>
            {!user ? (
              <button
                type="button"
                className="ns-drawer-auth-btn"
                data-ns-i18n="auth_signin"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  handleOpenAuth('signin');
                }}
              >
                تسجيل الدخول
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                className="ns-drawer-auth-btn signout"
                title="تسجيل الخروج"
                data-ns-i18n="auth_signout"
              >
                {t.sidebar.signOut}
              </button>
            )}
          </div>

        </div>
      </aside>
    </>
  );
}
