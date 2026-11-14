'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, Calendar, Sparkles, ArrowLeft, ShieldCheck, HeartHandshake } from 'lucide-react';
import type { PublicStoreProduct } from '@/lib/erpnext/types';

interface CustomerWelcomeHubProps {
  userName?: string;
  storeProducts?: PublicStoreProduct[];
}

export function CustomerWelcomeHub({ userName = 'عزيزنا المشترك', storeProducts = [] }: CustomerWelcomeHubProps) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-12 font-sans" dir="rtl">
      {/* Header Banner */}
      <header className="max-w-6xl mx-auto mb-10 text-center md:text-right">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm mb-4">
          <Sparkles className="w-4 h-4" />
          <span>بوابة المشتركين والخدمات الرقمية</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white mb-3">
          أهلاً بك، {userName} 👋
        </h1>
        <p className="text-slate-400 text-lg max-w-2xl">
          حسابك مفعل الآن كعميل مسجل في نيوتري شيفت. يمكنك الاستمتاع بالكتب والأدلة الرقمية المجانية، أو فتح ملفك الطبي لحجز الجلسات العلاجية.
        </p>
      </header>

      {/* Hero Action Cards Grid */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
        {/* Ghost SSO Free Digital Books Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-900/40 via-slate-900 to-slate-900 border border-emerald-500/30 p-8 flex flex-col justify-between group hover:border-emerald-500/50 transition">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-400">
              <BookOpen className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-white">مكتبة الأدلة والكتب الرقمية المجانية</h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              تصفح وحمّل جميع كتيبات التغذية، جداول تنظيم الوجبات، وأدلة التسوق الصحي مجاناً عبر منصة المحتوى بدون الحاجة لأي كلمة مرور إضافية.
            </p>
          </div>
          <div className="mt-8">
            <a
              href="/api/portal/sso/ghost?destination=/free-books/"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition shadow-lg shadow-emerald-500/20"
            >
              <span>دخول مكتبة الكتب المجانية</span>
              <ArrowLeft className="w-4 h-4" />
            </a>
          </div>
        </div>

        {/* Activate Patient Medical File CTA */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-900/40 via-slate-900 to-slate-900 border border-blue-500/30 p-8 flex flex-col justify-between group hover:border-blue-500/50 transition">
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
              <Calendar className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold text-white">حجز استشارة وتفعيل الملف الطبي</h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              جاهز لبدء رحلة التغذية العلاجية؟ احجز موعدك مع أخصائي التغذية وسنقوم بتفعيل ملفك الطبي فوراً وإرسال رابط التقييم الإكلينيكي المخصص لك.
            </p>
          </div>
          <div className="mt-8">
            <Link
              href="/book"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm transition shadow-lg shadow-blue-500/20"
            >
              <span>حجز موعد جلسة علاجية</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Featured Services & Store Showcase */}
      {storeProducts.length > 0 && (
        <section className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <HeartHandshake className="w-5 h-5 text-emerald-400" />
              <span>الباقات والمنتجات الرقمية المتاحة</span>
            </h3>
            <span className="text-xs text-slate-500">متجر نيوتري شيفت</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {storeProducts.slice(0, 3).map((prod) => {
              const priceDisplay = prod.prices?.['EGP']?.current || prod.prices?.['USD']?.current || 'متوفر';
              return (
                <div
                  key={prod.id || prod.itemCode}
                  className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition flex flex-col justify-between"
                >
                  <div>
                    <h4 className="font-bold text-white text-base mb-1">{prod.title}</h4>
                    <p className="text-xs text-slate-400 line-clamp-2 mb-4">{prod.sub || 'دليل رقمي متخصص من نيوتري شيفت.'}</p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800/80">
                    <span className="text-emerald-400 font-bold text-sm">
                      {priceDisplay}
                    </span>
                    <Link
                      href={`/store/${prod.itemSlug || prod.itemCode}`}
                      className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <span>تفاصيل</span>
                      <ArrowLeft className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Trust & Governance Footer */}
      <footer className="max-w-6xl mx-auto mt-16 pt-8 border-t border-slate-900 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>منظومة الرعاية الصحية الرقمية المعتمدة - نيوتري شيفت</span>
        </div>
        <div>
          <span>جميع الحقوق محفوظة © {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
