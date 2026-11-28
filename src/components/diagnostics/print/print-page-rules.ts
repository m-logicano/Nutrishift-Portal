export type PrintPaperFormat = 'a4' | 'a5' | 'thermal';
export type ThermalWidthMm = 80 | 70 | 60;

export const THERMAL_WIDTH_OPTIONS: readonly ThermalWidthMm[] = [80, 70, 60] as const;

const STANDARD_PAGE_RULES: Readonly<Record<Exclude<PrintPaperFormat, 'thermal'>, string>> = {
  a5: '@media print { @page { size: A5 portrait; margin: 8mm; } }',
  a4: '@media print { @page { size: A4 portrait; margin: 10mm; } }',
};

/**
 * Returns the CSS `@page` rule matching the selected paper format and thermal roll width
 * so browser print dialogs and thermal printer drivers receive exact page dimensions.
 */
export function getPrintPageCss(
  format: PrintPaperFormat,
  thermalWidthMm: ThermalWidthMm = 80
): string {
  if (format === 'thermal') {
    return `@media print { @page { size: ${thermalWidthMm}mm auto; margin: 0; } }`;
  }
  return STANDARD_PAGE_RULES[format];
}
