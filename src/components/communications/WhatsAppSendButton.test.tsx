import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { WhatsAppSendButton } from './WhatsAppSendButton';

describe('WhatsAppSendButton', () => {
  it('renders a direct wa.me link when onAutoSend is omitted', () => {
    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone="01012345678"
        message="Hello World"
        label="Chat on WhatsApp"
      />
    );

    expect(html).toContain('href="https://wa.me/201012345678?text=Hello%20World"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('Chat on WhatsApp');
  });

  it('renders a disabled button when phone number is invalid or null', () => {
    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone="invalid"
        label="Chat on WhatsApp"
      />
    );

    expect(html).toContain('disabled=""');
    expect(html).toContain('opacity-50 cursor-not-allowed');
    expect(html).toContain('title="رقم الهاتف غير صحيح"');
  });

  it('renders a disabled button with no-phone reason when phone is null or empty', () => {
    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone=""
        label="إرسال عبر واتساب"
      />
    );

    expect(html).toContain('disabled=""');
    expect(html).toContain('opacity-50 cursor-not-allowed');
    expect(html).toContain('title="لا يوجد رقم هاتف مسجل"');
  });

  it('renders a disabled button with English tooltip when locale is en and phone is missing', () => {
    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone={null}
        locale="en"
        label="Send via WhatsApp"
      />
    );

    expect(html).toContain('disabled=""');
    expect(html).toContain('opacity-50 cursor-not-allowed');
    expect(html).toContain('title="No registered phone number"');
  });

  it('renders disabled hover trigger wrapper when onAutoSend is provided but phone is missing', () => {
    const mockAutoSend = vi.fn().mockResolvedValue({ success: true });

    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone={undefined}
        message="Assessment Link"
        onAutoSend={mockAutoSend}
        label="إرسال عبر واتساب"
      />
    );

    expect(html).toContain('disabled=""');
    expect(html).toContain('cursor-not-allowed');
    expect(html).toContain('title="لا يوجد رقم هاتف مسجل"');
    // Shouldn't render interactive dropdown menu trigger when disabled
    expect(html).not.toContain('aria-haspopup="menu"');
  });

  it('renders icon shape button with accessible title/tooltip', () => {
    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone="01012345678"
        shape="icon"
        tooltip="مراسلة المريض"
      />
    );

    expect(html).toContain('href="https://wa.me/201012345678"');
    expect(html).toContain('title="مراسلة المريض"');
    expect(html).toContain('w-8 h-8 rounded-full');
  });

  it('renders dropdown trigger when onAutoSend is provided', () => {
    const mockAutoSend = vi.fn().mockResolvedValue({ success: true });

    const html = renderToStaticMarkup(
      <WhatsAppSendButton
        phone="01012345678"
        message="Assessment Link"
        onAutoSend={mockAutoSend}
        label="إرسال عبر واتساب"
      />
    );

    expect(html).toContain('إرسال عبر واتساب');
    expect(html).toContain('aria-haspopup="menu"');
  });
});
