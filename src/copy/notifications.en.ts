/**
 * English Localization Dictionary for Notifications & Communications
 * Adheres to Principle II (No Hardcoded Values)
 */

export const NOTIFICATIONS_COPY_EN = {
  bell: {
    tooltip: 'Notifications',
    unreadCountLabel: 'unread notifications',
  },
  drawer: {
    title: 'Notifications Center',
    allTab: 'All',
    unreadTab: 'Unread',
    markAllAsRead: 'Mark all as read',
    emptyTitle: 'No new notifications',
    emptyDescription: 'You are all caught up! New clinical and system updates will appear here.',
  },
  item: {
    markAsRead: 'Mark as read',
    dismiss: 'Dismiss',
    openAction: 'View Details',
    justNow: 'Just now',
    minutesAgo: '{m}m ago',
    hoursAgo: '{h}h ago',
    daysAgo: '{d}d ago',
  },
  categories: {
    appointment: 'Appointments & Clinic',
    clinical: 'Clinical & Nutrition',
    billing: 'Billing & Payments',
    system: 'System Alerts',
    general: 'General Updates',
  },
  preferences: {
    title: 'Communication & Notification Preferences',
    description: 'Customize how and where you receive notifications.',
    inAppChannel: 'In-App Portal Feed',
    whatsappChannel: 'WhatsApp Messages',
    smsChannel: 'SMS Text Messages',
    emailChannel: 'Email Notifications',
    quietHoursTitle: 'Quiet Hours (Do Not Disturb)',
    saveSuccess: 'Preferences updated successfully',
  },
  templates: {
    appointmentDelayedTitle: 'Appointment Delay Alert',
    appointmentDelayedBody: 'Dear Patient, there is a delay of {minutes} minutes with {doctorName}. Your new projected appointment time is {projectedTime}.',
    paymentReceiptTitle: 'Payment Receipt',
    paymentReceiptBody: 'Your payment of {amount} EGP for invoice {invoiceId} was received successfully.',
    dietPlanReadyTitle: 'Diet Plan Ready',
    dietPlanReadyBody: 'Nutritionist {doctorName} has published your updated personalized diet plan. Log in to review your meal targets.',
  },
} as const;
