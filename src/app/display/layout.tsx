import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'شاشة متابعة الطابور ودخول العيادات | نوتري شيفت',
  description: 'شاشة البث الرقمي المباشر لصالات الانتظار وشاشات التلفزيون الذكية',
};

export default function DisplayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      dir="rtl"
      className="tv-display-root w-screen h-screen overflow-hidden antialiased selection:bg-emerald-500 selection:text-white"
    >
      {children}
    </div>
  );
}
