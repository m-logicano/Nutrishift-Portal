import { describe, expect, it } from 'vitest';
import { WorkflowRegistryService } from '../workflow-registry.service';
import { registerWorkflowUtilityActions } from '../register-utility-actions';
import type { WorkflowExecutionContext } from '../../domain/contracts/workflow-registry.contract';

const baseContext: WorkflowExecutionContext = {
  instanceId: 'wfi_1',
  workflowId: 'wf_1',
  tenantId: 'tenant_1',
  triggerEvent: 'appointment.examination_completed',
  initialPayload: {},
  variables: {},
  stepHistory: [],
};

describe('registerWorkflowUtilityActions', () => {
  it('resolves male/female variants case-insensitively and converts Drive URLs to direct download', async () => {
    const registry = new WorkflowRegistryService();
    registerWorkflowUtilityActions(registry);
    const action = registry.getAction('workflows.resolve_variant_url')!;

    const maleRes = await action.execute(
      {
        selectorValue: 'Male',
        caseInsensitive: true,
        variants: {
          male: 'https://drive.google.com/file/d/11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q/view?usp=drive_link',
          female: 'https://drive.google.com/file/d/1o2iKFaubxOELUlZp_7H3vmn6fNpFmgtc/view?usp=drive_link',
        },
        autoConvertDirectDownload: true,
        outputKey: 'guideDownloadUrl',
        failIfUnmatched: false,
      },
      baseContext
    );

    expect(maleRes.success).toBe(true);
    expect(maleRes.output).toEqual({
      guideDownloadUrl: 'https://drive.google.com/uc?export=download&id=11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q',
      matchedVariantKey: 'male',
      variantMatched: true,
    });
  });

  it('handles missing or unmatched selector cleanly without crashing', async () => {
    const registry = new WorkflowRegistryService();
    registerWorkflowUtilityActions(registry);
    const action = registry.getAction('workflows.resolve_variant_url')!;

    const unmatched = await action.execute(
      {
        selectorValue: null,
        caseInsensitive: true,
        variants: { male: 'https://example.com/m.pdf' },
        autoConvertDirectDownload: true,
        outputKey: 'guideDownloadUrl',
        failIfUnmatched: false,
      },
      baseContext
    );

    expect(unmatched).toEqual({
      success: true,
      output: {
        guideDownloadUrl: null,
        matchedVariantKey: null,
        variantMatched: false,
      },
    });
  });

  it('uses fallbackUrl when selector does not match and respects failIfUnmatched', async () => {
    const registry = new WorkflowRegistryService();
    registerWorkflowUtilityActions(registry);
    const action = registry.getAction('workflows.resolve_variant_url')!;

    const fallback = await action.execute(
      {
        selectorValue: 'other',
        caseInsensitive: true,
        variants: { male: 'https://example.com/m.pdf' },
        fallbackUrl: 'https://example.com/general.pdf',
        autoConvertDirectDownload: false,
        outputKey: 'guideDownloadUrl',
        failIfUnmatched: true,
      },
      baseContext
    );

    expect(fallback.success).toBe(true);
    expect(fallback.output?.guideDownloadUrl).toBe('https://example.com/general.pdf');
    expect(fallback.output?.matchedVariantKey).toBe('fallback');
  });
});
