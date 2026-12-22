import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

function readProjectFile(relativePath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf-8');
}

function extractCssBlockZIndex(css: string, selector: string): number {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const blockRegex = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'm');
  const match = css.match(blockRegex);
  if (!match) {
    throw new Error(`CSS block not found for selector: ${selector}`);
  }
  const zMatch = match[1]?.match(/z-index:\s*(\d+)/);
  if (!zMatch?.[1]) {
    throw new Error(`z-index not found in CSS block for selector: ${selector}`);
  }
  return Number(zMatch[1]);
}

describe('Mobile Bottom Navigation Dock & Modal Layering', () => {
  const ghostCss = readProjectFile('src/app/ghost-portal.css');

  it('keeps mobile dock, header, and drawer z-indexes strictly below z-50 modals and overlays', () => {
    const headerZ = extractCssBlockZIndex(ghostCss, '.gh-ns-header');
    const langMenuZ = extractCssBlockZIndex(ghostCss, '.lang-dropdown-menu');
    const dockZ = extractCssBlockZIndex(ghostCss, '.ns-mobile-dock');
    const drawerBackdropZ = extractCssBlockZIndex(ghostCss, '.ns-mobile-drawer-backdrop');
    const drawerZ = extractCssBlockZIndex(ghostCss, '.ns-mobile-drawer');

    expect(headerZ).toBeLessThan(50);
    expect(langMenuZ).toBeLessThan(50);
    expect(dockZ).toBeLessThan(50);
    expect(drawerBackdropZ).toBeLessThan(50);
    expect(drawerZ).toBeLessThan(50);
    expect(drawerZ).toBeGreaterThan(drawerBackdropZ);
    expect(drawerBackdropZ).toBeGreaterThan(dockZ);
  });

  it('disables and hides .ns-mobile-dock when a modal or scroll-locked dialog is open', () => {
    expect(ghostCss).toContain('body[data-scroll-locked] .ns-mobile-dock');
    expect(ghostCss).toContain('body:has(.gh-portal-modal-overlay) .ns-mobile-dock');
    expect(ghostCss).toContain('body:has(.ns-auth-root) .ns-mobile-dock');
    expect(ghostCss).toContain('pointer-events: none !important;');
  });

  it('provides safe-area bottom offset and scroll clearance under mobile breakpoint', () => {
    expect(ghostCss).toContain('bottom: max(12px, env(safe-area-inset-bottom)) !important;');
    expect(ghostCss).toContain('scroll-padding-bottom: calc(96px + env(safe-area-inset-bottom));');
    expect(ghostCss).toContain('padding-bottom: calc(104px + env(safe-area-inset-bottom)) !important;');
  });

  it('ensures shared DialogContent and portal dialogs constrain mobile width and allow vertical scrolling', () => {
    const dialogFiles = [
      'src/components/ui/dialog.tsx',
      'src/components/portal/AppointmentBookingModal.tsx',
      'src/components/portal/AppointmentsWidget.tsx',
      'src/components/portal/ManualPaymentModal.tsx',
      'src/components/portal/PlanUpgradeDrawer.tsx',
      'src/components/portal/AdvancePaymentModal.tsx',
    ];

    for (const file of dialogFiles) {
      const content = readProjectFile(file);
      expect(content, `${file} missing mobile inset width`).toContain('w-[calc(100%-1.5rem)]');
      expect(content, `${file} missing max-h-[90dvh]`).toContain('max-h-[90dvh]');
      expect(content, `${file} missing overflow-y-auto`).toContain('overflow-y-auto');
    }
  });
});
