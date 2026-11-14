import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
}));

import { NutriAuthModal } from './NutriAuthModal';

describe('NutriAuthModal UI Rendering', () => {
  it('renders nothing when closed', () => {
    const html = renderToStaticMarkup(
      React.createElement(NutriAuthModal, {
        isOpen: false,
        initialTab: 'signin',
        onClose: () => {},
      })
    );
    expect(html).toBe('');
  });

  it('renders luxury sign-in dialog with accessible attributes and Google CTA', () => {
    const html = renderToStaticMarkup(
      React.createElement(NutriAuthModal, {
        isOpen: true,
        initialTab: 'signin',
        onClose: () => {},
      })
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('ns-form-signin');
    expect(html).toContain('ns-custom-google-btn');
    expect(html).toContain('signin-password');
  });

  it('renders sign-up view with live password strength meter and country options', () => {
    const html = renderToStaticMarkup(
      React.createElement(NutriAuthModal, {
        isOpen: true,
        initialTab: 'signup',
        onClose: () => {},
      })
    );
    expect(html).toContain('ns-form-signup');
    expect(html).toContain('signup-name');
    expect(html).toContain('signup-email');
    expect(html).toContain('signup-password');
    expect(html).toContain('signup-country');
    expect(html).toContain('8 أحرف على الأقل');
  });
});
