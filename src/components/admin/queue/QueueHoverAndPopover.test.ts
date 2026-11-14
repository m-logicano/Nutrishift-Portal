import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { QueueDelayHoverTile } from './QueueDelayHoverTile';
import { PatientInfoPopover } from './PatientInfoPopover';
import { QUEUE_CONFIG } from '@/config/queue';

describe('QueueDelayHoverTile component', () => {
  it('renders doctor delay tile with clean label, time value and delay details', () => {
    const html = renderToStaticMarkup(
      React.createElement(QueueDelayHoverTile, {
        variant: 'doctorDelay',
        label: 'الموعد بعد التأخير',
        value: '1:33 م',
        delayBadge: '+4 س 18 د تأخير',
        isDelayed: true,
        originalSlotValue: '9:15 ص',
        tooltipDescription: QUEUE_CONFIG.labels.slotAfterDelayTooltip,
      })
    );

    expect(html).toContain('الموعد بعد التأخير');
    expect(html).toContain('1:33 م');
    expect(html).toContain('animate-pulse');
  });

  it('renders queue delay tile with sparkles and on-time state when not delayed', () => {
    const html = renderToStaticMarkup(
      React.createElement(QueueDelayHoverTile, {
        variant: 'queueDelay',
        label: 'الموعد الفعلي المتوقع',
        value: '9:15 ص',
        delayBadge: null,
        isDelayed: false,
        originalSlotValue: '9:15 ص',
      })
    );

    expect(html).toContain('الموعد الفعلي المتوقع');
    expect(html).toContain('9:15 ص');
    expect(html).not.toContain('animate-pulse');
  });
});

describe('PatientInfoPopover component', () => {
  it('renders info icon trigger with accessibility aria attributes', () => {
    const html = renderToStaticMarkup(
      React.createElement(PatientInfoPopover, {
        patientId: 'PAT-2026-00002',
        patientName: 'elhedya site',
      })
    );

    expect(html).toContain(QUEUE_CONFIG.labels.patientInfoTriggerAria);
  });
});
