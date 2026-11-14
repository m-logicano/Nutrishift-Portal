'use client';

import React, { useState } from 'react';
import { NutriAuthModal } from './NutriAuthModal';
import { useLocale } from '@/lib/i18n/LocaleContext';

/**
 * Portal login CTA box exposing only actually supported authentication mechanisms
 * (Email/Password credentials, Google OAuth, Password Recovery, and Registration via NutriAuthModal).
 */
export function PublicHomeAuthBox() {
  const { t } = useLocale();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'signin' | 'signup'>('signin');

  return (
    <>
      <div className="gh-portal-direct-auth-row" style={{ marginBottom: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <button
          type="button"
          className="gh-btn-accent"
          onClick={() => {
            setModalTab('signin');
            setModalOpen(true);
          }}
          style={{
            fontSize: '1.5rem',
            padding: '1.05rem 1.6rem',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.6rem',
            width: '100%',
            boxShadow: '0 4px 14px rgba(197, 155, 72, 0.25)',
            cursor: 'pointer',
          }}
        >
          <span>🔐</span>
          <span>{t.authGate.btnPasswordOrGoogle}</span>
        </button>

        <button
          type="button"
          className="gh-portal-btn-submit"
          onClick={() => {
            setModalTab('signup');
            setModalOpen(true);
          }}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          <span>{t.authGate.createAccountBtn}</span>
        </button>
      </div>

      <NutriAuthModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTab={modalTab}
      />
    </>
  );
}
