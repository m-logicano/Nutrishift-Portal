import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AssessmentLinkActions } from './AssessmentLinkActions';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

describe('AssessmentLinkActions', () => {
  const copy = assessmentsCopyAr.dispatch;

  it('renders deterministic assessment url and copy/open actions', () => {
    const html = renderToStaticMarkup(
      <AssessmentLinkActions
        appointmentId="APT-001"
        patientId="PAT-001"
        patientName="سارة أحمد"
        patientPhone="01012345678"
      />
    );

    expect(html).toContain('APT-001');
    expect(html).toContain('PAT-001');
    expect(html).toContain(copy.copyLink);
    expect(html).toContain(copy.openSurvey);
    expect(html).toContain(copy.sendWhatsApp);
  });

  it('renders inline variant with compact WhatsApp button and badge', () => {
    const html = renderToStaticMarkup(
      <AssessmentLinkActions
        appointmentId="APT-002"
        patientId="PAT-002"
        patientName="محمد علي"
        patientPhone="01112345678"
        variant="inline"
        dispatchStatus="sent"
      />
    );

    expect(html).toContain(copy.statuses.sent);
    expect(html).toContain(copy.copyLink);
    expect(html).toContain(copy.openSurvey);
    expect(html).toContain(copy.sendWhatsApp);
  });

  it('renders patient-cta variant with prominent survey action', () => {
    const html = renderToStaticMarkup(
      <AssessmentLinkActions
        appointmentId="APT-003"
        patientId="PAT-003"
        patientName="هدى محمود"
        variant="patient-cta"
      />
    );

    expect(html).toContain(copy.startSurveyNow);
    expect(html).toContain(copy.copyLink);
  });

  it('never leaks assessment url or send buttons when dispatchStatus is awaiting_prerequisites', () => {
    const html = renderToStaticMarkup(
      <AssessmentLinkActions
        appointmentId="APT-004"
        patientId="PAT-004"
        patientName="كريم علي"
        variant="patient-cta"
        dispatchStatus="awaiting_prerequisites"
      />
    );

    expect(html).toContain(copy.statuses.awaiting_prerequisites);
    expect(html).toContain(copy.awaitingPrerequisitesNotice);
    expect(html).not.toContain('forms.fillout.com');
    expect(html).not.toContain(copy.startSurveyNow);
    expect(html).not.toContain(copy.copyLink);
  });

  it('renders Record Vitals action in inline variant when awaiting_prerequisites without leaking link or send buttons', () => {
    const html = renderToStaticMarkup(
      <AssessmentLinkActions
        appointmentId="APT-005"
        formId="evu5SnvQzaus"
        patientId="PAT-005"
        patientName="أسماء عطية"
        variant="inline"
        dispatchStatus="awaiting_prerequisites"
        onRecordVitals={() => {}}
      />
    );

    expect(html).toContain(copy.statuses.awaiting_prerequisites);
    expect(html).toContain(assessmentsCopyAr.modal.prerequisites.recordVitalsCta);
    expect(html).not.toContain('forms.fillout.com');
    expect(html).not.toContain(copy.copyLink);
    expect(html).not.toContain(copy.sendWhatsApp);
  });

  it('never renders Record Vitals staff CTA in patient-cta variant even if onRecordVitals is passed', () => {
    const html = renderToStaticMarkup(
      <AssessmentLinkActions
        appointmentId="APT-006"
        patientId="PAT-006"
        patientName="مريض"
        variant="patient-cta"
        dispatchStatus="awaiting_prerequisites"
        onRecordVitals={() => {}}
      />
    );

    expect(html).not.toContain('<button');
    expect(html).not.toContain('forms.fillout.com');
  });
});
