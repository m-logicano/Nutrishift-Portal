import { describe, expect, it } from 'vitest';
import { extractGoogleDriveFileId, toDirectDownloadUrl } from './direct-download-url';

describe('direct-download-url', () => {
  it('converts standard Google Drive /file/d/<id>/view share links', () => {
    const shareUrl = 'https://drive.google.com/file/d/11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q/view?usp=drive_link';
    expect(extractGoogleDriveFileId(shareUrl)).toBe('11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q');
    expect(toDirectDownloadUrl(shareUrl)).toBe(
      'https://drive.google.com/uc?export=download&id=11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q'
    );
  });

  it('converts multi-account /file/u/0/d/<id>/view links', () => {
    const url = 'https://drive.google.com/file/u/0/d/1o2iKFaubxOELUlZp_7H3vmn6fNpFmgtc/view?usp=sharing';
    expect(toDirectDownloadUrl(url)).toBe(
      'https://drive.google.com/uc?export=download&id=1o2iKFaubxOELUlZp_7H3vmn6fNpFmgtc'
    );
  });

  it('converts open?id=, uc?id=, and drive.usercontent.google.com URLs', () => {
    expect(toDirectDownloadUrl('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQr')).toBe(
      'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQr'
    );
    expect(toDirectDownloadUrl('https://drive.google.com/uc?id=1AbCdEfGhIjKlMnOpQr&export=view')).toBe(
      'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQr'
    );
    expect(
      toDirectDownloadUrl('https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOpQr&export=download')
    ).toBe('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQr');
  });

  it('passes non-Drive HTTPS URLs through unchanged', () => {
    const cdnUrl = 'https://cdn.nutri-shift.com/guides/25-tips.pdf?v=2';
    expect(extractGoogleDriveFileId(cdnUrl)).toBeNull();
    expect(toDirectDownloadUrl(cdnUrl)).toBe(cdnUrl);
  });

  it('rejects unsafe protocols and malformed URLs', () => {
    expect(() => toDirectDownloadUrl('javascript:alert(1)')).toThrow();
    expect(() => toDirectDownloadUrl('data:text/html,hi')).toThrow();
    expect(() => toDirectDownloadUrl('not-a-url')).toThrow();
    expect(() => toDirectDownloadUrl('')).toThrow();
  });
});
