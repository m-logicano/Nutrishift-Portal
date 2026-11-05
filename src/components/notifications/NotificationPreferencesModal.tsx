'use client';

import React, { useState } from 'react';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { X, Save, Sliders, Bell, MessageSquare, Mail, Smartphone, Moon } from 'lucide-react';

interface NotificationPreferencesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialChannels?: string[];
  initialQuietHours?: { start?: string; end?: string };
  onSave: (preferences: {
    enabledChannels: string[];
    quietHoursStart?: string;
    quietHoursEnd?: string;
  }) => Promise<void>;
}

export const NotificationPreferencesModal: React.FC<NotificationPreferencesModalProps> = ({
  isOpen,
  onClose,
  initialChannels = ['in_app', 'whatsapp'],
  initialQuietHours = { start: '22:00', end: '08:00' },
  onSave,
}) => {
  const [channels, setChannels] = useState<string[]>(initialChannels);
  const [quietStart, setQuietStart] = useState(initialQuietHours.start || '22:00');
  const [quietEnd, setQuietEnd] = useState(initialQuietHours.end || '08:00');
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const toggleChannel = (ch: string) => {
    setChannels((prev) =>
      prev.includes(ch) ? prev.filter((item) => item !== ch) : [...prev, ch]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSave({
        enabledChannels: channels,
        quietHoursStart: quietStart,
        quietHoursEnd: quietEnd,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const channelOptions = [
    { id: 'in_app', label: NOTIFICATIONS_COPY_AR.preferences.inAppChannel, icon: Bell },
    { id: 'whatsapp', label: NOTIFICATIONS_COPY_AR.preferences.whatsappChannel, icon: MessageSquare },
    { id: 'sms', label: NOTIFICATIONS_COPY_AR.preferences.smsChannel, icon: Smartphone },
    { id: 'email', label: NOTIFICATIONS_COPY_AR.preferences.emailChannel, icon: Mail },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-background rounded-2xl shadow-2xl border border-border p-6 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-lg text-foreground">
              {NOTIFICATIONS_COPY_AR.preferences.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="py-4 space-y-6">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-3">
              القنوات المفعلة
            </label>
            <div className="space-y-3">
              {channelOptions.map((opt) => {
                const Icon = opt.icon;
                const isChecked = channels.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center justify-between p-3 rounded-xl border transition-colors cursor-pointer ${
                      isChecked
                        ? 'border-primary/50 bg-primary/5'
                        : 'border-border/60 hover:bg-muted/30'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-sm font-medium text-foreground">{opt.label}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleChannel(opt.id)}
                      className="w-4 h-4 rounded text-primary focus:ring-primary/20 accent-primary"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Quiet Hours */}
          <div className="p-4 rounded-xl bg-muted/40 border border-border/60 space-y-3">
            <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
              <Moon className="w-4 h-4 text-primary" />
              {NOTIFICATIONS_COPY_AR.preferences.quietHoursTitle}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground block mb-1">من الساعة</label>
                <input
                  type="time"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-sm font-medium"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1">حتى الساعة</label>
                <input
                  type="time"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-sm font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl hover:bg-muted text-muted-foreground"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow-sm"
          >
            <Save className="w-4 h-4" />
            حفظ التفضيلات
          </button>
        </div>
      </div>
    </div>
  );
};
