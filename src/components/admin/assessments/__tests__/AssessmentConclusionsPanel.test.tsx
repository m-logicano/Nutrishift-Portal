import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { ChannelReadinessDTO } from '@/lib/communications/channel-readiness.service';
import type { RecommendationDispatchSummary } from '@/modules/assessments/domain/assessment.types';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import { MessageDeliveryStatusBadge } from '@/components/communications/MessageDeliveryStatusBadge';
import { PatientMessagePreviewModal } from '@/components/communications/PatientMessagePreviewModal';
import { AssessmentConclusionsPanel } from '../AssessmentConclusionsPanel';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock('@/actions/assessment-recommendations', () => ({
  saveAssessmentConclusionsAction: vi.fn(),
  sendAssessmentRecommendationsAction: vi.fn(),
  confirmAssessmentRecommendationsManualSendAction: vi.fn(),
}));

const CHANNELS: readonly ChannelReadinessDTO[] = [
  { channel: 'whatsapp', ready: true, destination: '201012345678', unavailableReason: null },
  { channel: 'email', ready: true, destination: 'patient@example.com', unavailableReason: null },
  { channel: 'sms', ready: true, destination: '201012345678', unavailableReason: null },
  { channel: 'telegram', ready: false, destination: null, unavailableReason: 'telegram_unlinked' },
  { channel: 'in_app', ready: true, destination: 'PAT-001', unavailableReason: null },
];

const TEMPLATES: readonly MessageTemplateDTO[] = [
  {
    id: 'tpl-rec-default',
    tenantId: 'tenant-1',
    categoryId: 'cat-1',
    slug: ASSESSMENT_CONFIG.recommendations.defaultTemplateSlug,
    templateKey: 'assessments.public_recommendations',
    isSystem: true,
    ownerModule: 'assessments',
    direction: 'outbound_clinic_to_patient',
    titleAr: 'توصيات التقييم الإكلينيكي',
    titleEn: 'Clinical Assessment Recommendations',
    supportedChannels: ['whatsapp', 'email', 'telegram', 'sms', 'in_app'],
    subjectAr: 'توصيات {{formTitle}}',
    subjectEn: 'Recommendations for {{formTitle}}',
    bodyAr: 'أهلاً {{salutation}}\n{{recommendations}}',
    bodyEn: 'Hello {{salutation}},\n\n{{recommendations}}\n\n— NutriShift',
    metaTemplateName: null,
    defaultResourceRef: null,
    variablesHint: ['salutation', 'formTitle', 'recommendations'],
    requiredVariables: ['salutation', 'formTitle', 'recommendations'],
    channelOverrides: [],
    isActive: true,
    version: 1,
    createdBy: 'seed',
    updatedBy: 'seed',
    createdAt: '2026-12-29 09:00:00',
    updatedAt: '2026-12-29 09:00:00',
  },
];

const EMPTY_DISPATCH: RecommendationDispatchSummary = {
  status: 'not_sent',
  isOutdated: false,
  attemptCount: 0,
  latestChannel: null,
  latestMessageId: null,
  latestSentAt: null,
  latestDeliveredAt: null,
  latestSentBy: null,
  latestError: null,
  history: [],
};

describe('AssessmentConclusionsPanel & Reusable Communication Center Components', () => {
  it('renders both Private Conclusions and Public Recommendations when authorized, plus AI insert helper', () => {
    const html = renderToStaticMarkup(
      <AssessmentConclusionsPanel
        assessmentId="assess-1"
        formTitle="Primary Nutritional Assessment"
        dateLabel="2026-12-29"
        docStatus="In_Review"
        version={2}
        hasLedgerEntry
        patientId="PAT-001"
        patientName="Ahmed Ali"
        patientSalutation="Mr. Ahmed"
        practitionerName="Dr. Omar"
        initialPrivateConclusions="Private internal reminder"
        initialPublicRecommendations="Drink 2.5L water daily"
        conclusionsUpdatedBy="Dr. Omar"
        conclusionsUpdatedAt="2026-12-29 10:00:00"
        allSectionsData={{
          aiAnalysisMeta: { priorityActions: ['Increase daily fiber intake'] },
        }}
        channels={CHANNELS}
        templates={TEMPLATES}
        dispatchSummary={EMPTY_DISPATCH}
        canViewPrivateConclusions
        canEditConclusions
        canSendRecommendations
        canManageTemplates
        locale="en"
      />
    );

    expect(html).toContain('Private Conclusions');
    expect(html).toContain('Staff Only • Never Sent');
    expect(html).toContain('Private internal reminder');
    expect(html).toContain('Public Recommendations');
    expect(html).toContain('Drink 2.5L water daily');
    expect(html).toContain('Insert from AI Suggested Actions');
    expect(html).toContain('Preview &amp; Send to Patient');
  });

  it('omits Private Conclusions completely when user lacks clinical write permission', () => {
    const html = renderToStaticMarkup(
      <AssessmentConclusionsPanel
        assessmentId="assess-1"
        formTitle="Primary Nutritional Assessment"
        dateLabel="2026-12-29"
        docStatus="In_Review"
        version={1}
        hasLedgerEntry
        patientId="PAT-001"
        patientName="Ahmed Ali"
        patientSalutation="Mr. Ahmed"
        practitionerName="Receptionist"
        initialPrivateConclusions={null}
        initialPublicRecommendations="Eat balanced meals"
        conclusionsUpdatedBy={null}
        conclusionsUpdatedAt={null}
        channels={CHANNELS}
        templates={TEMPLATES}
        dispatchSummary={EMPTY_DISPATCH}
        canViewPrivateConclusions={false}
        canEditConclusions={false}
        canSendRecommendations
        canManageTemplates={false}
        locale="en"
      />
    );

    expect(html).not.toContain('assessment-private-conclusions');
    expect(html).toContain('Public Recommendations');
    expect(html).toContain('Eat balanced meals');
  });

  it('renders live delivery status, outdated badge, and failure banner', () => {
    const html = renderToStaticMarkup(
      <AssessmentConclusionsPanel
        assessmentId="assess-1"
        formTitle="Primary Nutritional Assessment"
        dateLabel="2026-12-29"
        docStatus="Approved"
        version={4}
        hasLedgerEntry
        patientId="PAT-001"
        patientName="Ahmed Ali"
        patientSalutation="Mr. Ahmed"
        practitionerName="Dr. Omar"
        initialPrivateConclusions="Private"
        initialPublicRecommendations="Updated guidance"
        conclusionsUpdatedBy="Dr. Omar"
        conclusionsUpdatedAt="2026-12-29 12:00:00"
        channels={CHANNELS}
        templates={TEMPLATES}
        dispatchSummary={{
          status: 'delivered',
          isOutdated: true,
          attemptCount: 2,
          latestChannel: 'whatsapp',
          latestMessageId: 'msg-2',
          latestSentAt: '2026-12-29 11:00:00',
          latestDeliveredAt: '2026-12-29 11:00:05',
          latestSentBy: 'Dr. Omar',
          latestError: null,
          history: [],
        }}
        canViewPrivateConclusions
        canEditConclusions
        canSendRecommendations
        canManageTemplates={false}
        locale="en"
      />
    );

    expect(html).toContain('Delivered');
    expect(html).toContain('Edited since last send');
    expect(html).toContain('Send History (2)');
    expect(html).toContain('Preview &amp; Resend');
  });

  it('renders PatientMessagePreviewModal with channel switcher, seeded template selector, and WhatsApp send control', () => {
    const html = renderToStaticMarkup(
      <PatientMessagePreviewModal
        open
        onClose={vi.fn()}
        patientName="Ahmed Ali"
        channels={CHANNELS}
        templates={TEMPLATES}
        defaultTemplateSlug={ASSESSMENT_CONFIG.recommendations.defaultTemplateSlug}
        templateVariables={{
          salutation: 'Mr. Ahmed',
          patientName: 'Ahmed Ali',
          formTitle: 'Primary Assessment',
          recommendations: 'Hydrate well',
          practitionerName: 'Dr. Omar',
          assessmentDate: '2026-12-29',
        }}
        fallbackBody="Hydrate well"
        canSend
        canManageTemplates
        onAutoSend={vi.fn()}
        onManualWhatsAppConfirm={vi.fn()}
        locale="en"
      />
    );

    expect(html).toContain('Preview &amp; Send Message');
    expect(html).toContain('WhatsApp');
    expect(html).toContain('Email');
    expect(html).toContain('Telegram');
    expect(html).toContain('In-App Portal');
    expect(html).toContain('Clinical Assessment Recommendations');
    expect(html).toContain('Hello Mr. Ahmed');
    expect(html).toContain('Hydrate well');
    expect(html).toContain('/admin/communications/templates');
    expect(html).toContain('Send via WhatsApp');
  });

  it('renders compact MessageDeliveryStatusBadge for cards and queues', () => {
    const html = renderToStaticMarkup(
      <MessageDeliveryStatusBadge
        status="manual"
        isOutdated
        size="xs"
        locale="en"
      />
    );

    expect(html).toContain('Sent Manually');
    expect(html).toContain('Outdated');
  });
});
