/**
 * Contract: Booking Flow Localization Interfaces
 * Feature: 045-booking-tab-localization
 * Adheres to Constitution Principle II (No Hardcoded Strings in Code) & VI (Strict Type Safety)
 */

import type { SupportedLocale } from '@/lib/i18n/types';

export interface BookingLocalizationContract {
  /**
   * Returns true if the provided locale string is an Arabic variant.
   */
  isArabic(locale: SupportedLocale | string): boolean;

  /**
   * Resolves the copy dictionary for appointments based on the locale.
   */
  getAppointmentsCopy(locale: SupportedLocale | string): {
    desk: {
      quickAppointmentBtn: string;
      tabDirectory: string;
      tabCalendar: string;
      tabBooking: string;
    };
    quickBooking: {
      totalDurationLabel: (mins: number) => string;
      activePackageBanner: {
        title: (packageName: string) => string;
        activeBadge: string;
        quotasLabel: (quotasFormatted: string) => string;
        deductOption: string;
      };
      primaryServiceLabel: string;
      summary: {
        durationUnit: string;
        packageCoveredNotice: string;
        submittingBtn: string;
      };
    };
    paymentControl: {
      timingLabel: string;
      modesLabel: string;
      amountSection: {
        title: string;
        currency: string;
      };
    };
  };
}
