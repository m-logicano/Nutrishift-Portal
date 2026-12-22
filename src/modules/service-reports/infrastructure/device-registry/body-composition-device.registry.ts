import type {
  BodyCompositionDeviceModel,
  BodyCompositionDeviceSpec,
  IBodyCompositionDeviceRegistry,
} from '../../domain/body-composition-device.types';
import { INBODY_H30_SPEC } from '../../domain/specs/inbody-h30.device-spec';
import { INBODY_H40_SPEC } from '../../domain/specs/inbody-h40.device-spec';
import { OMRON_BF511_SPEC } from '../../domain/specs/omron-bf511.device-spec';

export class BodyCompositionDeviceRegistry implements IBodyCompositionDeviceRegistry {
  private readonly specs = new Map<string, BodyCompositionDeviceSpec>();

  constructor() {
    this.register(INBODY_H30_SPEC);
    this.register(INBODY_H40_SPEC);
    this.register(OMRON_BF511_SPEC);
  }

  register(spec: BodyCompositionDeviceSpec): void {
    if (!spec || !spec.model) {
      throw new Error('BodyCompositionDeviceRegistry: Spec must have a valid model.');
    }
    this.specs.set(spec.model.toUpperCase(), spec);
  }

  getDeviceSpec(model: BodyCompositionDeviceModel | string): BodyCompositionDeviceSpec {
    const key = (model ?? '').trim().toUpperCase();
    const spec = this.specs.get(key);
    if (!spec) {
      throw new Error(
        `BodyCompositionDeviceRegistry: Device specification for model "${model}" is not registered.`
      );
    }
    return spec;
  }

  detectDeviceFromHeaders(
    headers: readonly string[],
    sampleRows?: readonly Record<string, string>[]
  ): BodyCompositionDeviceSpec | null {
    const normalizedHeaders = headers.map((h) => h.trim().toLowerCase());

    // 1. Check if sample rows have an explicit device indicator (e.g. Measurement device. = H40)
    if (sampleRows && sampleRows.length > 0) {
      for (const row of sampleRows) {
        for (const [k, v] of Object.entries(row)) {
          const normKey = k.trim().toLowerCase();
          if (normKey.includes('device') || normKey === 'model') {
            const trimmedVal = v.trim().toUpperCase();
            if (trimmedVal.includes('H40')) {
              return this.specs.get('H40') ?? null;
            }
            if (trimmedVal.includes('H30')) {
              return this.specs.get('H30') ?? null;
            }
            if (trimmedVal.includes('OMRON') || trimmedVal.includes('BF511')) {
              return this.specs.get('OMRON_BF511') ?? null;
            }
          }
        }
      }
    }

    // 2. Check Omron BF511 signature headers (Skeletal Muscle % + Body Fat %)
    const isOmronBf511 = OMRON_BF511_SPEC.csvHeaderSignature.every((sig) =>
      normalizedHeaders.includes(sig.toLowerCase())
    );
    if (isOmronBf511) {
      return this.specs.get('OMRON_BF511') ?? null;
    }

    // 3. Check H40 signature headers (e.g., soft lean mass or leg muscle level)
    const isH40 = INBODY_H40_SPEC.csvHeaderSignature.some((sig) =>
      normalizedHeaders.includes(sig.toLowerCase())
    );
    if (isH40) {
      return this.specs.get('H40') ?? null;
    }

    // 3. Check H30 signature headers
    const isH30 = INBODY_H30_SPEC.csvHeaderSignature.every((sig) =>
      normalizedHeaders.includes(sig.toLowerCase())
    );
    if (isH30) {
      return this.specs.get('H30') ?? null;
    }

    return null;
  }

  listAll(): readonly BodyCompositionDeviceSpec[] {
    return Array.from(this.specs.values());
  }
}

export const bodyCompositionDeviceRegistry = new BodyCompositionDeviceRegistry();
