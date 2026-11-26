import React from 'react';
import { AlertTriangle, CalendarClock, ClipboardCheck, ShieldCheck } from 'lucide-react';
import { LOCALE_CONFIG } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import { UploadTokenAuthError } from '@/modules/upload-tokens/domain/upload-token.types';
import { scopedUploadTokenService } from '@/modules/upload-tokens/application/scoped-upload-token.service';
import { ensureInvestigationUploadHandlerRegistered } from '@/modules/investigations/infrastructure/upload-target-handler';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScopedPatientUploadForm } from './components/ScopedPatientUploadForm';

interface PublicUploadPageProps {
  readonly params: Promise<{ token: string }>;
}

/**
 * Unauthenticated, zero-PII scoped patient diagnostic upload portal.
 * Exposes ONLY first name, requested test labels, preparation instructions, and expiry metadata.
 */
export default async function ScopedPatientUploadPage({
  params,
}: PublicUploadPageProps): Promise<React.ReactElement> {
  ensureInvestigationUploadHandlerRegistered();
  const [{ token }, { locale }] = await Promise.all([params, resolveAdminLocale()]);
  const decodedToken = decodeURIComponent(token);
  const copy = getInvestigationsCopy(locale);
  const dir = LOCALE_CONFIG.dirByUiLocale[locale];

  let tokenState: Awaited<ReturnType<typeof scopedUploadTokenService.validateToken>> | null = null;
  try {
    tokenState = await scopedUploadTokenService.validateToken(decodedToken);
  } catch (err) {
    if (!(err instanceof UploadTokenAuthError)) {
      throw err;
    }
    tokenState = null;
  }

  if (!tokenState) {
    return (
      <main dir={dir} className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full border-slate-200 bg-white shadow-sm">
          <CardHeader className="text-center space-y-2">
            <AlertTriangle className="w-10 h-10 text-[#C59B48] mx-auto" />
            <CardTitle className="text-base font-bold text-[#1C3B2B]">
              {copy.uploadPortal.invalidOrExpiredTitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center text-xs text-slate-600">
            {copy.uploadPortal.invalidOrExpiredDesc}
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main dir={dir} className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-xl space-y-5">
        <header className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1C3B2B] px-3 py-1 text-[11px] font-medium text-white">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C59B48]" />
            {copy.print.clinicTitle}
          </div>
          <h1 className="text-xl font-bold text-[#1C3B2B] pt-2">{copy.uploadPortal.pageTitle}</h1>
          <p className="text-sm text-slate-700">
            {copy.uploadPortal.greetingPrefix} {tokenState.displayFirstName}
          </p>
        </header>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-[#1C3B2B] flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#C59B48]" />
              {copy.uploadPortal.requestedTestsHeading}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-slate-700">
            <ul className="list-disc ps-5 space-y-1">
              {tokenState.requestedItemsSummary.map((item, idx) => (
                <li key={`${item}-${idx}`}>{item}</li>
              ))}
            </ul>

            {tokenState.prepInstructionsSummary.length > 0 && (
              <div className="rounded-xl border border-[#C59B48]/30 bg-[#C59B48]/10 p-3 space-y-1">
                <div className="font-semibold text-[#1C3B2B]">{copy.uploadPortal.prepHeading}</div>
                <ul className="list-disc ps-4 space-y-0.5 text-slate-700">
                  {tokenState.prepInstructionsSummary.map((line, idx) => (
                    <li key={`${line}-${idx}`}>{line}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-slate-500 border-t border-slate-100">
              <span className="flex items-center gap-1">
                <CalendarClock className="w-3.5 h-3.5" />
                {copy.uploadPortal.expiresAtLabel}: {tokenState.expiresAtIso.slice(0, 10)}
              </span>
              <span>
                {copy.uploadPortal.remainingUploadsLabel}: {tokenState.remainingUploads}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="pt-6">
            <ScopedPatientUploadForm
              rawToken={decodedToken}
              locale={locale}
              initialRemainingUploads={tokenState.remainingUploads}
            />
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
