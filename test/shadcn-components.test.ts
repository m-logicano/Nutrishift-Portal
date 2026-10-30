import { describe, it, expect } from 'vitest';
import { buttonVariants } from '@/components/ui/button';
import { badgeVariants } from '@/components/ui/badge';

describe('Clinical Light shadcn/ui Component System', () => {
  it('generates emerald default button variant', () => {
    const cls = buttonVariants({ variant: 'default' });
    expect(cls).toContain('bg-emerald-600');
    expect(cls).toContain('text-white');
  });

  it('generates royal gold button variant with warm gradients', () => {
    const cls = buttonVariants({ variant: 'gold' });
    expect(cls).toContain('from-amber-500');
    expect(cls).toContain('via-amber-600');
    expect(cls).toContain('text-white');
  });

  it('generates crisp secondary button variant', () => {
    const cls = buttonVariants({ variant: 'secondary' });
    expect(cls).toContain('bg-slate-100');
    expect(cls).toContain('text-slate-800');
  });

  it('generates badge variants correctly for emerald and gold', () => {
    const defaultBadge = badgeVariants({ variant: 'default' });
    expect(defaultBadge).toContain('text-emerald-800');
    expect(defaultBadge).toContain('bg-emerald-50');

    const goldBadge = badgeVariants({ variant: 'gold' });
    expect(goldBadge).toContain('text-amber-900');
    expect(goldBadge).toContain('font-bold');
  });

  it('generates destructive badge and button correctly', () => {
    const destBadge = badgeVariants({ variant: 'destructive' });
    expect(destBadge).toContain('bg-red-50');
    expect(destBadge).toContain('text-red-700');

    const destBtn = buttonVariants({ variant: 'destructive' });
    expect(destBtn).toContain('bg-red-600');
  });
});
