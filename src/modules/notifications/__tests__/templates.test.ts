import { describe, it, expect } from 'vitest';
import { renderTemplate } from '../templates';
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

  it('compiles assessment_invitation template with patient name and hydrated Fillout link', () => {
    const type: NotificationType = 'assessment_invitation';
    const rendered = renderTemplate(type, {
      patientName: 'سارة أحمد',
      assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00100&appointment=APT-0042',
    });

    expect(rendered.subject).toContain('التقييم');
    expect(rendered.body).toContain('سارة أحمد');
    expect(rendered.body).toContain('https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00100&appointment=APT-0042');
    expect(rendered.body).not.toMatch(/\{\{[a-zA-Z0-9_]+\}\}/);
  });
});
