import {
  type BodyCompositionDeviceSpec,
  type ParsedScanMetrics,
} from '../../domain/body-composition-device.types';
import {
  bodyCompositionDeviceRegistry,
  BodyCompositionDeviceRegistry,
} from '../device-registry/body-composition-device.registry';

export interface RawParsedScanItem {
  readonly externalScanId: string;
  readonly rawTimestamp: string;
  readonly assessedAt: string;
  readonly deviceModel: string;
  readonly metrics: ParsedScanMetrics;
  readonly extendedMetrics: Record<string, unknown> | null;
}

export interface InBodyCollectiveCsvParseResult {
  readonly deviceSpec: BodyCompositionDeviceSpec;
  readonly scans: readonly RawParsedScanItem[];
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseTimestampToDateTime(rawTimestamp: string): string {
  const trimmed = rawTimestamp.trim();
  // Format: YYYYMMDDHHmmss (14 digits)
  const compactMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
  if (compactMatch) {
    const [, y, m, d, hh, mm, ss] = compactMatch;
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  // Format: YYYYMMDD (8 digits)
  const dateOnlyMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return `${y}-${m}-${d} 00:00:00`;
  }

  // Fallback to JS Date parsing
  const parsedDate = new Date(trimmed);
  if (!Number.isNaN(parsedDate.getTime())) {
    const y = parsedDate.getFullYear();
    const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const d = String(parsedDate.getDate()).padStart(2, '0');
    const hh = String(parsedDate.getHours()).padStart(2, '0');
    const mm = String(parsedDate.getMinutes()).padStart(2, '0');
    const ss = String(parsedDate.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
  }

  throw new Error(`InBodyCollectiveCsvParser: Unrecognized timestamp format "${rawTimestamp}".`);
}

export class InBodyCollectiveCsvParser {
  constructor(
    private readonly registry: BodyCompositionDeviceRegistry = bodyCompositionDeviceRegistry
  ) {}

  parse(csvContent: string): InBodyCollectiveCsvParseResult {
    // 1. Strip UTF-8 BOM if present
    const cleanContent = csvContent.replace(/^\uFEFF/, '').trim();
    if (!cleanContent) {
      throw new Error('InBodyCollectiveCsvParser: CSV file is empty.');
    }

    const lines = cleanContent
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length < 2) {
      throw new Error('InBodyCollectiveCsvParser: CSV must contain a header row and at least one data row.');
    }

    // 2. Detect Delimiter (comma vs semicolon)
    const headerLine = lines[0];
    const commaCount = (headerLine.match(/,/g) || []).length;
    const semicolonCount = (headerLine.match(/;/g) || []).length;
    const delimiter = semicolonCount > commaCount ? ';' : ',';

    const rawHeaders = parseCsvLine(headerLine, delimiter);

    // 3. Parse sample rows to assist device detection
    const sampleRows: Record<string, string>[] = [];
    for (let i = 1; i < Math.min(lines.length, 6); i++) {
      const values = parseCsvLine(lines[i], delimiter);
      const row: Record<string, string> = {};
      rawHeaders.forEach((h, idx) => {
        row[h] = values[idx] ?? '';
      });
      sampleRows.push(row);
    }

    // 4. Detect Device Spec
    const deviceSpec = this.registry.detectDeviceFromHeaders(rawHeaders, sampleRows);
    if (!deviceSpec) {
      throw new Error(
        'InBodyCollectiveCsvParser: Unsupported or unknown device format. Supported devices: InBody Dial H30, H40, Omron BF511.'
      );
    }

    // 5. Parse Data Rows
    const scans: RawParsedScanItem[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = parseCsvLine(lines[i], delimiter);
      if (values.length === 0 || values.every((v) => v === '')) {
        continue;
      }

      const rowMap: Record<string, string> = {};
      rawHeaders.forEach((h, idx) => {
        rowMap[h] = values[idx] ?? '';
      });

      // Find Date/Timestamp column
      let rawDate = '';
      for (const [k, v] of Object.entries(rowMap)) {
        const normKey = k.trim().toLowerCase();
        if (normKey === 'date' || normKey.includes('time') || normKey === 'تاريخ') {
          rawDate = v.trim();
          break;
        }
      }

      if (!rawDate) {
        continue; // Skip rows without valid timestamp
      }

      const assessedAt = parseTimestampToDateTime(rawDate);
      const externalScanId = `${deviceSpec.model}-${rawDate}`;
      const parsedMetrics = deviceSpec.parseRow(rowMap);

      scans.push({
        externalScanId,
        rawTimestamp: rawDate,
        assessedAt,
        deviceModel: deviceSpec.model,
        metrics: parsedMetrics,
        extendedMetrics: parsedMetrics.extendedMetrics ?? null,
      });
    }

    return {
      deviceSpec,
      scans,
    };
  }
}

export const inBodyCollectiveCsvParser = new InBodyCollectiveCsvParser();

export function parseInBodyCollectiveCsv(csvContent: string): InBodyCollectiveCsvParseResult {
  return inBodyCollectiveCsvParser.parse(csvContent);
}
