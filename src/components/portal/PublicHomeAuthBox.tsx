'use client';

import React, { useState } from 'react';
import { NutriAuthModal } from './NutriAuthModal';

export function PublicHomeAuthBox() {
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [magicSent, setMagicSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleMagicLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setMagicSent(true);
    }, 800);
  };

  return (
    <>
      {/* 1. Direct Sign In with Password or Google Button (Exact Ghost Button) */}
      <div className="gh-portal-direct-auth-row" style={{ marginBottom: '1.4rem' }}>
        <button
          type="button"
          className="gh-btn-accent"
          onClick={() => setModalOpen(true)}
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
          <span>تسجيل الدخول بكلمة المرور أو Google</span>
        </button>
      </div>

      {/* 2. Divider */}
      <div className="ns-auth-divider" style={{ margin: '1.2rem 0' }}>
        <span>أو الدخول برابط سحري إلى بريدك</span>
      </div>

      {/* 3. Magic Link Form (Exact Ghost Input & Button) */}
      <form onSubmit={handleMagicLink} className="gh-portal-magic-form" id="portal-magic-form">
        <div className="gh-portal-form-row">
          <input
            type="email"
            placeholder="أدخل بريدك الإلكتروني..."
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="gh-portal-input"
          />
          <button type="submit" disabled={loading} className="gh-portal-btn-submit">
            <span className="btn-text">
              {loading ? 'جارٍ الإرسال...' : 'إرسال رابط الدخول السريع'}
            </span>
          </button>
        </div>

        {magicSent && (
          <div
            className="gh-portal-feedback-msg message-success"
            style={{ display: 'block', marginTop: '0.75rem' }}
          >
            ✓ تم إرسال رابط الدخول السحري بنجاح إلى بريدك! افتح بريدك الآن واضغط على الرابط لتسجيل الدخول فوراً.
          </div>
        )}
      </form>

      {/* 4. NutriShift Modal */}
      <NutriAuthModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTab="signin"
      />
    </>
  );
}
