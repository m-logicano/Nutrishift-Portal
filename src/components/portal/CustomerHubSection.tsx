'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, UserCheck, BookOpen, Calendar, ArrowLeft, ArrowRight, FileText, ShoppingBag } from 'lucide-react';
import { PORTAL_CUSTOMER_COPY_AR } from '@/copy/portal-customer.ar';
import { PORTAL_CUSTOMER_COPY_EN } from '@/copy/portal-customer.en';

export interface CustomerHubSectionProps {
  userName?: string;
  customerId?: string;
  onOpenApplyDialog: () => void;
  onNavigateTab?: (tabId: string) => void;
  currentLang?: 'ar' | 'en';
}

export function CustomerHubSection({
  userName = 'عزيزنا المشترك',
  customerId,
  onOpenApplyDialog,
  onNavigateTab,
  currentLang = 'ar',
}: CustomerHubSectionProps) {
  const isAr = currentLang !== 'en';
  const copy = isAr ? PORTAL_CUSTOMER_COPY_AR : PORTAL_CUSTOMER_COPY_EN;
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const handleGoToProducts = () => {
    if (onNavigateTab) {
      onNavigateTab('products');
    } else if (typeof window !== 'undefined') {
      window.location.hash = '#tab-products';
    }
  };

  return (
    <div className="customer-hub-section space-y-6">
      {/* 1. Portal Native Hero Card */}
      <div className="gh-portal-hero-card">
        <div className="hero-text-side">
          <div className="hero-badge">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>{copy.hero.badge}</span>
          </div>
          <h2 className="hero-greeting">
            <span id="erp-customer-display-name">{copy.hero.welcomePrefix} {userName}</span> 👋
          </h2>
          <p className="hero-desc">
            {copy.hero.subtitle}
          </p>
          {customerId && (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-black/25 text-amber-200 text-xs font-mono mb-4 border border-white/10">
              <span className="font-sans font-semibold">{copy.hero.customerIdLabel}</span>
              <span className="tracking-wider">{customerId}</span>
            </div>
          )}
          <div className="hero-action-buttons">
            <button
              type="button"
              onClick={onOpenApplyDialog}
              className="gh-btn-accent inline-flex items-center justify-center gap-2"
              data-testid="customer-hero-apply-btn"
            >
              <span>{copy.cards.activatePatient.cta}</span>
              <FileText className="w-4 h-4" />
            </button>
            <a
              href="/api/portal/sso/ghost?destination=/free-books/"
              className="gh-btn-light inline-flex items-center justify-center gap-2"
            >
              <span>{copy.cards.freeLibrary.cta}</span>
              <ArrowIcon className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {/* 2. Three Action Cards Grid (Portal Style) */}
      <div className="gh-portal-cards-grid">
        {/* Card 1: Activate Medical File */}
        <div className="gh-card-box highlight-box" data-testid="customer-card-activate">
          <div className="box-header">
            <span className="box-icon text-blue-600">
              <UserCheck className="w-6 h-6" />
            </span>
            <h3 className="box-title">{copy.cards.activatePatient.title}</h3>
            <span className="box-tag bg-blue-100 text-blue-800">{copy.cards.activatePatient.badge}</span>
          </div>
          <div className="box-body">
            <p className="subhead-desc leading-relaxed">
              {copy.cards.activatePatient.desc}
            </p>
          </div>
          <div className="box-footer">
            <button
              type="button"
              onClick={onOpenApplyDialog}
              className="box-link-btn flex items-center justify-center gap-2"
            >
              <span>{copy.cards.activatePatient.cta}</span>
              <FileText className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Card 2: Free Digital Library */}
        <div className="gh-card-box" data-testid="customer-card-library">
          <div className="box-header">
            <span className="box-icon text-emerald-600">
              <BookOpen className="w-6 h-6" />
            </span>
            <h3 className="box-title">{copy.cards.freeLibrary.title}</h3>
            <span className="box-tag bg-emerald-100 text-emerald-800">{copy.cards.freeLibrary.badge}</span>
          </div>
          <div className="box-body">
            <p className="subhead-desc leading-relaxed">
              {copy.cards.freeLibrary.desc}
            </p>
          </div>
          <div className="box-footer">
            <a
              href="/api/portal/sso/ghost?destination=/free-books/"
              className="box-link-btn flex items-center justify-center gap-2 text-center"
            >
              <span>{copy.cards.freeLibrary.cta}</span>
              <ArrowIcon className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Card 3: Clinical Consultation Booking */}
        <div className="gh-card-box" data-testid="customer-card-booking">
          <div className="box-header">
            <span className="box-icon text-purple-600">
              <Calendar className="w-6 h-6" />
            </span>
            <h3 className="box-title">{copy.cards.bookConsultation.title}</h3>
            <span className="box-tag bg-purple-100 text-purple-800">{copy.cards.bookConsultation.badge}</span>
          </div>
          <div className="box-body">
            <p className="subhead-desc leading-relaxed">
              {copy.cards.bookConsultation.desc}
            </p>
          </div>
          <div className="box-footer">
            <Link
              href="/book"
              className="box-link-btn flex items-center justify-center gap-2 text-center"
            >
              <span>{copy.cards.bookConsultation.cta}</span>
              <ArrowIcon className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* 3. Available Products & Store Showcase (Single Source of Truth -> Direct Route to Products Tab) */}
      <div className="gh-card-box mt-6" data-testid="customer-store-routing-card">
        <div className="box-header">
          <span className="box-icon text-amber-600">
            <ShoppingBag className="w-5 h-5" />
          </span>
          <h3 className="box-title">{copy.store.title}</h3>
          <span className="box-tag bg-amber-100 text-amber-800">
            {isAr ? 'المتجر الرقمي' : 'Digital Store'}
          </span>
        </div>
        <div className="box-body">
          <p className="subhead-desc mb-5 leading-relaxed text-slate-600 dark:text-slate-300">
            {copy.store.subtitle}
          </p>
        </div>
        <div className="box-footer">
          <button
            type="button"
            onClick={handleGoToProducts}
            className="gh-btn-accent inline-flex items-center justify-center gap-2"
            data-testid="customer-goto-store-btn"
          >
            <span>{copy.store.cta}</span>
            <ArrowIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
