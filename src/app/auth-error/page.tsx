'use client';

import { useEffect, Suspense } from 'react';
import { signOut } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const reason = searchParams.get('reason') || 'unauthorized';

  useEffect(() => {
    // Terminate local session and clear cookies cleanly
    const timer = setTimeout(() => {
      signOut({ callbackUrl: `/login?reason=${encodeURIComponent(reason)}` });
    }, 1200);

    return () => clearTimeout(timer);
  }, [reason]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F8F6] text-[#1C3B2B] p-4">
      <div className="max-w-md w-full bg-white border border-[#E6EAE7] rounded-3xl p-8 text-center shadow-lg font-cairo">
        <div className="w-12 h-12 bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] rounded-full flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black mb-2 text-[#1C3B2B]">انتهت صلاحية الجلسة أو تم تسجيل الخروج</h2>
        <p className="text-[#56685E] text-xs sm:text-sm mb-6 leading-relaxed">
          تم تحديث حالة جلستك مع خادم السجلات الطبية. جاري إعادة توجيهك إلى صفحة تسجيل الدخول...
        </p>
        <div className="w-full bg-[#E6EAE7] h-2 rounded-full overflow-hidden">
          <div className="bg-[#C59B48] h-full w-2/3 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export default function AuthErrorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F9F8F6]" />}>
      <AuthErrorContent />
    </Suspense>
  );
}
