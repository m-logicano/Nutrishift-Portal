import React from 'react';
import { SettingsNavTabs } from '@/components/admin/settings/SettingsNavTabs';

export default function AdminSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* Settings Section Header & Group-Scoped Navigation Tabs */}
      <div className="border-b border-slate-200/80 pb-3">
        <SettingsNavTabs />
      </div>

      {/* View Content */}
      <div className="min-h-[600px]">{children}</div>
    </div>
  );
}
