import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { AppointmentModalitySelector } from '../AppointmentModalitySelector';
import { ONLINE_CARE_COPY } from '@/copy/online-care';

describe('AppointmentModalitySelector', () => {
  it('renders In-Clinic and Telehealth options with Arabic copy by default', () => {
    const html = renderToStaticMarkup(
      <AppointmentModalitySelector
        modality="In-Clinic"
        onChangeModality={vi.fn()}
        meetingLink=""
        onChangeMeetingLink={vi.fn()}
        locale="ar"
      />
    );

    expect(html).toContain(ONLINE_CARE_COPY.ar.modality.inClinic);
    expect(html).toContain(ONLINE_CARE_COPY.ar.modality.telehealth);
    expect(html).not.toContain(ONLINE_CARE_COPY.ar.modality.meetingLink);
  });

  it('renders meeting link input when modality is Telehealth', () => {
    const html = renderToStaticMarkup(
      <AppointmentModalitySelector
        modality="Telehealth"
        onChangeModality={vi.fn()}
        meetingLink="https://meet.google.com/abc-defg-hij"
        onChangeMeetingLink={vi.fn()}
        locale="ar"
      />
    );

    expect(html).toContain(ONLINE_CARE_COPY.ar.modality.meetingLink);
    expect(html).toContain('https://meet.google.com/abc-defg-hij');
  });

  it('renders English copy when locale is en', () => {
    const html = renderToStaticMarkup(
      <AppointmentModalitySelector
        modality="Telehealth"
        onChangeModality={vi.fn()}
        meetingLink=""
        onChangeMeetingLink={vi.fn()}
        locale="en"
      />
    );

    expect(html).toContain(ONLINE_CARE_COPY.en.modality.inClinic);
    expect(html).toContain(ONLINE_CARE_COPY.en.modality.telehealth);
    expect(html).toContain(ONLINE_CARE_COPY.en.modality.meetingLink);
  });
});
