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

  it('declares ghost layer before components and utilities prior to Tailwind import', () => {
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    const layerDecl = '@layer theme, base, ghost, components, utilities;';
    const layerIndex = globalsCss.indexOf(layerDecl);
    const tailwindIndex = globalsCss.indexOf('@import "tailwindcss";');

    expect(layerIndex).toBeGreaterThanOrEqual(0);
    expect(tailwindIndex).toBeGreaterThan(layerIndex);
  });

  it('layers .admin-root heading resets inside @layer components without clobbering Tailwind heading utilities', () => {
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    const componentsLayerMatch = globalsCss.match(/@layer components\s*\{[\s\S]*?\n\}/);
    expect(componentsLayerMatch).not.toBeNull();

    const componentsBlock = componentsLayerMatch?.[0] ?? '';
    expect(componentsBlock).toContain('.admin-root h1');
    expect(componentsBlock).not.toContain('color: inherit !important');

    const outsideComponents = globalsCss.replace(componentsBlock, '');
    expect(outsideComponents).not.toMatch(/\.admin-root h1\s*\{\s*font-size:\s*inherit/);
  });

  it('declares @theme defining --font-sans with Alexandria and Cairo in globals.css', () => {
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    expect(globalsCss).toContain('@theme');
    expect(globalsCss).toMatch(/--font-sans:\s*['"]Alexandria['"]/);
    expect(globalsCss).toMatch(/--font-heading:\s*['"]Alexandria['"]/);
  });

  it('sets admin root base font-size to 0.96875rem (15.5px) for Arabic optical legibility', () => {
    const globalsCss = fs.readFileSync(path.resolve(__dirname, '../src/app/globals.css'), 'utf-8');
    expect(globalsCss).toContain('font-size: 0.96875rem !important');
  });

  it('guards Ghost portal public body and heading typography against html.is-admin pre-hydration', () => {
    const ghostPortalCss = fs.readFileSync(
      path.resolve(__dirname, '../src/app/ghost-portal.css'),
      'utf-8'
    );
    expect(ghostPortalCss).toContain('html:not(.is-admin) body:not(.is-admin)');
    expect(ghostPortalCss).toContain('html:not(.is-admin) body:not(.is-admin) h1');
    expect(ghostPortalCss).not.toMatch(/(?<!html:not\(\.is-admin\)\s)body:not\(\.is-admin\)\s*\{/);
    expect(ghostPortalCss).not.toMatch(/(?<!html:not\(\.is-admin\)\s)body:not\(\.is-admin\)\s+h1\b/);
  });
});
