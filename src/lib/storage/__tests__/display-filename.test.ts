import { describe, expect, it } from 'vitest';
import {
  buildDisplayFileName,
  extractFileBasename,
  splitFileTitleAndExtension,
} from '../display-filename';

describe('display-filename helpers', () => {
  it('strips both Unix and Windows path prefixes safely', () => {
    expect(extractFileBasename('../../folder/scan.pdf')).toBe('scan.pdf');
    expect(extractFileBasename('C:\\fakepath\\تحليل دم.JPG')).toBe('تحليل دم.JPG');
  });

  it('splits Arabic and English filenames into title and lowercase extension', () => {
    expect(splitFileTitleAndExtension('تحليل صورة دم كاملة.PDF')).toEqual({
      displayTitle: 'تحليل صورة دم كاملة',
      extension: '.pdf',
    });
    expect(splitFileTitleAndExtension('IMG_20261203.PNG')).toEqual({
      displayTitle: 'IMG_20261203',
      extension: '.png',
    });
  });

  it('falls back to MIME-derived extension or default .pdf when extension is missing', () => {
    expect(splitFileTitleAndExtension('camera_capture', 'image/webp')).toEqual({
      displayTitle: 'camera_capture',
      extension: '.webp',
    });
    expect(splitFileTitleAndExtension('report', 'application/octet-stream')).toEqual({
      displayTitle: 'report',
      extension: '.pdf',
    });
  });

  it('truncates overly long titles to configured maximum length', () => {
    const longTitle = `${'a'.repeat(160)}.pdf`;
    const result = splitFileTitleAndExtension(longTitle);
    expect(result.displayTitle).toHaveLength(120);
    expect(result.extension).toBe('.pdf');
  });

  it('recombines display title and extension without duplicating the extension', () => {
    expect(buildDisplayFileName('CBC Results', '.pdf')).toBe('CBC Results.pdf');
    expect(buildDisplayFileName('CBC Results.PDF', '.pdf')).toBe('CBC Results.PDF');
    expect(buildDisplayFileName('   ', 'jpg')).toBe('doc.jpg');
  });
});
