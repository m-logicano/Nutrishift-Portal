import { resolveServiceType } from '@/modules/catalog/service';
import { describe, it, expect, vi } from 'vitest';

describe('resolveServiceType', () => {
  it('returns custom_service_type when set', () => {
    expect(resolveServiceType('anything', 'follow_up')).toBe('follow_up');
  });

  it('infers follow_up from item_code containing revisit', () => {
    expect(resolveServiceType('1st_revisit', null)).toBe('follow_up');
  });

  it('infers package_session for prod_ codes', () => {
    expect(resolveServiceType('prod_VGuLP2wWqCwfU4', null)).toBe('package_session');
  });

  it('defaults to consultation and emits console.warn when no type can be inferred', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = resolveServiceType('unknown-item-xyz', null);
    expect(result).toBe('consultation');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknown-item-xyz'));
    warn.mockRestore();
  });
});
