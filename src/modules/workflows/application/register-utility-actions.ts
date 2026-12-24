import { z } from 'zod';
import { toDirectDownloadUrl } from '@/lib/media/direct-download-url';
import type { IWorkflowRegistry } from '../domain/contracts/workflow-registry.contract';

const ResolveVariantUrlInputSchema = z.object({
  selectorValue: z.string().nullable().optional().describe('Context variable to match, e.g. $patientSex'),
  caseInsensitive: z.boolean().default(true).describe('Match variant keys ignoring letter case'),
  variants: z
    .record(z.string(), z.string().url())
    .describe('Key-to-URL map editable in Workflow Studio (e.g. male / female URLs)'),
  fallbackUrl: z.string().url().optional().describe('Optional URL used when selectorValue does not match any variant'),
  autoConvertDirectDownload: z
    .boolean()
    .default(true)
    .describe('Convert Google Drive view/share links into direct auto-download URLs'),
  outputKey: z.string().trim().min(1).default('resolvedFileUrl').describe('Context variable name for the resolved URL'),
  failIfUnmatched: z.boolean().default(false).describe('Fail the workflow step when no variant or fallback matches'),
});

const DirectDownloadUrlInputSchema = z.object({
  url: z.string().trim().min(1).describe('Raw URL or $variable to convert into an auto-download URL'),
  outputKey: z.string().trim().min(1).default('downloadUrl').describe('Context variable name for the output URL'),
});

function lookupVariantEntry(
  variants: Record<string, string>,
  rawKey: string | null | undefined,
  caseInsensitive: boolean
): { key: string; url: string } | null {
  if (!rawKey) return null;
  const trimmed = rawKey.trim();
  if (!trimmed || trimmed.startsWith('$')) return null;

  if (Object.prototype.hasOwnProperty.call(variants, trimmed)) {
    return { key: trimmed, url: variants[trimmed] };
  }
  if (!caseInsensitive) return null;

  const targetLower = trimmed.toLowerCase();
  for (const [k, v] of Object.entries(variants)) {
    if (k.trim().toLowerCase() === targetLower) {
      return { key: k, url: v };
    }
  }
  return null;
}

/**
 * Registers generic, reusable utility workflow actions with zero hardcoded URLs or domain rules.
 */
export function registerWorkflowUtilityActions(registry: IWorkflowRegistry): void {
  registry.registerAction({
    id: 'workflows.resolve_variant_url',
    module: 'workflows',
    label: 'Resolve Variant File URL',
    description:
      'Selects a dynamic URL from a configurable key-value map (e.g. male/female) and optionally converts Google Drive links to auto-download URLs.',
    inputSchema: ResolveVariantUrlInputSchema,
    outputHints: ['$resolvedFileUrl (or custom outputKey)', '$matchedVariantKey', '$variantMatched'],
    execute: async (input) => {
      try {
        const matched = lookupVariantEntry(input.variants, input.selectorValue, input.caseInsensitive);
        const rawUrl = matched?.url ?? input.fallbackUrl ?? null;

        if (!rawUrl) {
          if (input.failIfUnmatched) {
            return {
              success: false,
              error: `No URL variant matched selectorValue="${input.selectorValue ?? ''}".`,
            };
          }
          return {
            success: true,
            output: {
              [input.outputKey]: null,
              matchedVariantKey: null,
              variantMatched: false,
            },
          };
        }

        const finalUrl = input.autoConvertDirectDownload ? toDirectDownloadUrl(rawUrl) : rawUrl;
        return {
          success: true,
          output: {
            [input.outputKey]: finalUrl,
            matchedVariantKey: matched?.key ?? 'fallback',
            variantMatched: true,
          },
        };
      } catch (err) {
        return {
          success: false,
          error: (err as Error).message,
        };
      }
    },
  });

  registry.registerAction({
    id: 'media.to_direct_download_url',
    module: 'workflows',
    label: 'Convert to Direct Download URL',
    description: 'Transforms a Google Drive share link into a direct auto-download URL.',
    inputSchema: DirectDownloadUrlInputSchema,
    outputHints: ['$downloadUrl (or custom outputKey)'],
    execute: async (input) => {
      try {
        const downloadUrl = toDirectDownloadUrl(input.url);
        return {
          success: true,
          output: {
            [input.outputKey]: downloadUrl,
          },
        };
      } catch (err) {
        return {
          success: false,
          error: (err as Error).message,
        };
      }
    },
  });
}
