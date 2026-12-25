import { z } from 'zod';
import { RESOURCE_CONFIG } from '@/config/resources';

const IPV4_PATTERN = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateOrLoopbackIp(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (RESOURCE_CONFIG.urlSecurity.blockedHostnames.has(lower)) {
    return true;
  }
  if (lower.endsWith('.localhost') || lower.endsWith('.local')) {
    return true;
  }
  if (lower.startsWith('[') && (lower.startsWith('[fc') || lower.startsWith('[fd') || lower.startsWith('[fe80:'))) {
    return true;
  }
  const match = IPV4_PATTERN.exec(lower);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * Strict HTTPS-only, SSRF-hardened URL validator for registered resource assets.
 * Rejects javascript:, data:, file:, plain http:, localhost, and RFC-1918 private IPs.
 */
export function validateSafeResourceUrl(rawUrl: string): { ok: true; url: string } | { ok: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: 'URL cannot be empty.' };
  }
  if (trimmed.length > RESOURCE_CONFIG.validation.maxUrlLength) {
    return {
      ok: false,
      reason: `URL exceeds maximum length of ${RESOURCE_CONFIG.validation.maxUrlLength} characters.`,
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Invalid URL format.' };
  }
  if (!(RESOURCE_CONFIG.urlSecurity.allowedProtocols as readonly string[]).includes(parsed.protocol)) {
    return { ok: false, reason: `Only HTTPS URLs are allowed (received "${parsed.protocol}").` };
  }
  if (isPrivateOrLoopbackIp(parsed.hostname)) {
    return { ok: false, reason: `Private or loopback host "${parsed.hostname}" is not permitted.` };
  }
  return { ok: true, url: parsed.toString() };
}

export const SafeResourceUrlSchema = z
  .string()
  .trim()
  .superRefine((val, ctx) => {
    const res = validateSafeResourceUrl(val);
    if (!res.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: res.reason,
      });
    }
  });
