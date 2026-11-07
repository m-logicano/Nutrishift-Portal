/**
 * Contract: Public Booking Share UI & Configuration
 * Feature: 033-public-booking-share-card
 */

export interface PublicBookingShareProps {
  /** Optional custom CSS class name */
  className?: string;
  /** Whether the banner starts collapsed */
  defaultCollapsed?: boolean;
  /** Optional close callback when displayed as a dismissible accordion */
  onClose?: () => void;
}

export interface PublicBookingShareCopyDictionary {
  badge: string;
  triggerBtn: string;
  title: string;
  note: string;
  copyLinkBtn: string;
  copiedFeedback: string;
  openPageBtn: string;
  shareWhatsappBtn: string;
  whatsappMessage: (url: string) => string;
  collapseTooltip: string;
  closeBtn: string;
}

export interface PublicBookingRoutesConfig {
  publicBooking: string;
}
