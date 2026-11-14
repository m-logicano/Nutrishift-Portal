import fs from 'node:fs/promises';
import path from 'node:path';
import { evu5SnvQzausConfig } from '@/config/forms/evu5SnvQzaus.config';
import {
  auditFilloutConfigAgainstQuestions,
  extractQuestionsFromFilloutJson,
  type VerifyFilloutConfigResult,
} from '@/modules/assessments/application/verify-fillout-config';

interface CliOptions {
  mode: 'live' | 'sample';
  samplePath?: string;
  strict: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  let mode: 'live' | 'sample' | null = null;
  let samplePath: string | undefined;
  let strict = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--live') {
      mode = 'live';
    } else if (arg === '--sample') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error('[verify-fillout-config] --sample requires a path to a JSON file');
      }
      mode = 'sample';
      samplePath = next;
      i += 1;
    } else if (arg === '--strict') {
      strict = true;
    }
  }

  if (!mode) {
    throw new Error(
      'Usage: npx tsx scripts/verify-fillout-config.ts (--live | --sample <json-path>) [--strict]'
    );
  }

  return { mode, samplePath, strict };
}

async function fetchLiveFilloutQuestions(formId: string): Promise<unknown> {
  const apiKey = process.env.FILLOUT_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      '[verify-fillout-config] FILLOUT_API_KEY environment variable is required for --live mode'
    );
  }

  const baseUrl = (process.env.FILLOUT_API_BASE_URL || 'https://api.fillout.com').replace(/\/+$/, '');
  const endpoint = `${baseUrl}/v1/api/forms/${encodeURIComponent(formId)}`;
  const response = await fetch(endpoint, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(
      `[verify-fillout-config] Fillout API ${response.status} ${response.statusText}: ${body}`
    );
  }

  return response.json();
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));

  let rawJson: unknown;
  let source: VerifyFilloutConfigResult['source'];

  if (opts.mode === 'live') {
    rawJson = await fetchLiveFilloutQuestions(evu5SnvQzausConfig.formId);
    source = 'fillout_api';
  } else {
    const resolved = path.resolve(process.cwd(), opts.samplePath!);
    const rawText = await fs.readFile(resolved, 'utf8');
    rawJson = JSON.parse(rawText) as unknown;
    source = 'sample_payload';
  }

  const questions = extractQuestionsFromFilloutJson(rawJson);
  const result = auditFilloutConfigAgainstQuestions(evu5SnvQzausConfig, questions, source);

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);

  if (opts.strict && result.hasBlockingPlaceholders) {
    process.stderr.write(
      `[verify-fillout-config] Blocking placeholders detected (${result.missingConfiguredWidgets.filter((m) => m.isLikelyPlaceholder).length} missing placeholder IDs)\n`
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
