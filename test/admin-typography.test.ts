import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Admin Typography Configuration', () => {
  it('imports Alexandria, Cairo, and Zain in RootLayout', () => {
    const layoutContent = fs.readFileSync(path.resolve(__dirname, '../src/app/layout.tsx'), 'utf-8');
    expect(layoutContent).toContain('family=Alexandria');
    expect(layoutContent).toContain('family=Cairo');
    expect(layoutContent).toContain('family=Zain');
  });

  it('declares Alexandria, Cairo, and Zain in globals.css font stacks', () => {
    const cssContent = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    expect(cssContent).toMatch(/Alexandria.*Cairo.*Zain/);
  });

  it('does NOT declare legacy 62.5% font-size on html in globals.css or screen.css', () => {
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    const screenCss = fs.readFileSync(path.resolve(__dirname, '../src/app/screen.css'), 'utf-8');
    expect(globalsCss).not.toContain('62.5%');
    expect(screenCss).not.toContain('62.5%');
  });
});
