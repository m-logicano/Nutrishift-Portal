import React from 'react';
import { RefreshCw } from 'lucide-react';

export default function FinancialLoading() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-slate-400 gap-3" dir="rtl">
      <RefreshCw className="w-6 h-6 animate-spin text-purple-600" />
      <span className="text-xs font-medium">جاري تحميل البيانات المالية...</span>
    </div>
  );
}
