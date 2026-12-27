import { describe, it, expect } from 'vitest';
import { renderTemplate, renderWhatsAppAssessmentMessage } from '../templates';
import type { NotificationType } from '../types';

describe('Notification Templates (Spec 057 US1)', () => {
  it('renders bookingSequenceNumber instead of raw {{queueToken}} in appointment_reminder', () => {
    const rendered = renderTemplate('appointment_reminder', {
      patientName: 'أحمد علي',
      serviceName: 'استشارة تغذية',
      date: '2026-11-15',
      startTime: '02:30 م',
      bookingSequenceNumber: '7',
      price: '450 EGP',
      assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-1&appointment=APT-1',
    });

    expect(rendered.body).toContain('#7');
    expect(rendered.body).not.toContain('{{queueToken}}');
    expect(rendered.body).not.toContain('{{bookingSequenceNumber}}');
    expect(rendered.body).toContain('https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-1&appointment=APT-1');
  });

  it('compiles assessment_invitation template with salutation, form title, and Fillout link', () => {
    const type: NotificationType = 'assessment_invitation';
    const rendered = renderTemplate(type, {
      patientName: 'سارة أحمد',
      salutation: 'د. سارة أحمد',
      formTitle: 'تقييم حالة التغذية الأساسي',
      assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00100&appointment=APT-0042',
    });

    expect(rendered.subject).toContain('تقييم حالة التغذية الأساسي');
    expect(rendered.body).toContain('د. سارة أحمد');
    expect(rendered.body).toContain('تقييم حالة التغذية الأساسي');
    expect(rendered.body).toContain('https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00100&appointment=APT-0042');
    expect(rendered.body).not.toMatch(/\{\{[a-zA-Z0-9_]+\}\}/);
  });

  it('renders custom per-form WhatsApp template with respectful salutation and form title', () => {
    const message = renderWhatsAppAssessmentMessage({
      patientName: 'أحمد محمود',
      salutation: 'م. أحمد محمود',
      formTitle: 'جدول تذكر الاكل في 3 ايام ماضية',
      customMessageTemplate: 'أهلاً بحضرتك يا {{salutation}}، ياريت تسجل {{formTitle}} هنا: {{assessmentUrl}}',
      assessmentUrl: 'https://docs.google.com/forms/d/e/test/viewform',
      locale: 'ar',
    });

    expect(message).toContain('م. أحمد محمود');
    expect(message).toContain('جدول تذكر الاكل في 3 ايام ماضية');
    expect(message).toContain('https://docs.google.com/forms/d/e/test/viewform');
    expect(message).not.toMatch(/\{\{[a-zA-Z0-9_]+\}\}/);
  });

  it('appends assessmentUrl if omitted from custom template and defaults to respectful prefix', () => {
    const message = renderWhatsAppAssessmentMessage({
      patientName: 'Karim Adel',
      formTitle: '3-Symptoms Intake',
      customMessageTemplate: 'Hello {{salutation}}, please fill {{formTitle}}.',
      assessmentUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus',
      locale: 'en',
    });

    expect(message).toContain('Hello Mr. Karim Adel, please fill 3-Symptoms Intake.');
    expect(message).toContain('https://forms.fillout.com/t/aevNFNY2Gcus');
  });

  it('uses warm Egyptian Arabic default naming the specific form when no custom template is set', () => {
    const message = renderWhatsAppAssessmentMessage({
      patientName: 'خالد حسن',
      formTitle: 'استمارة الأعراض والشكاوى الرئيسية',
      assessmentUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus',
      locale: 'ar',
    });

    expect(message).toContain('أستاذ خالد حسن');
    expect(message).toContain('استمارة الأعراض والشكاوى الرئيسية');
    expect(message).toContain('https://forms.fillout.com/t/aevNFNY2Gcus');
  });
});
