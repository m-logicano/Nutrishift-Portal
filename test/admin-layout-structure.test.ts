import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('AdminLayout Structure', () => {
  it('renders AdminSidebar instead of horizontal navigation in header', () => {
    const layoutCode = fs.readFileSync(path.resolve(__dirname, '../src/app/admin/layout.tsx'), 'utf-8');
    expect(layoutCode).toContain('<AdminSidebar');
    expect(layoutCode).not.toContain('<nav className="hidden lg:flex items-center gap-1.5 mr-2">');
  });

  it('preserves CommandPalette search and MobileNavDrawer in topbar', () => {
    const layoutCode = fs.readFileSync(path.resolve(__dirname, '../src/app/admin/layout.tsx'), 'utf-8');
    expect(layoutCode).toContain('<CommandPalette');
    expect(layoutCode).toContain('<MobileNavDrawer');
  });
});
