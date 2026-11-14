'use client';

import React from 'react';
import { Users, UserPlus, Phone, Calendar, Heart } from 'lucide-react';

export interface CandidatePatientSummary {
  patientId: string;
  patientName: string;
  mobile: string;
  customer?: string;
  familyRole?: string;
  primaryPatientId?: string;
  age?: number;
  gender?: string;
}

interface FamilyMembersCardProps {
  customerName: string;
  members: CandidatePatientSummary[];
  onAddMemberClick?: () => void;
}

export function FamilyMembersCard({
  customerName,
  members,
  onAddMemberClick,
}: FamilyMembersCardProps) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 font-sans text-slate-100" dir="rtl">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">ملفات العائلة المرتبطة</h3>
            <p className="text-xs text-slate-400">حساب الفوترة: {customerName}</p>
          </div>
        </div>

        {onAddMemberClick && (
          <button
            onClick={onAddMemberClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة فرد عائلة</span>
          </button>
        )}
      </div>

      <div className="mt-4 space-y-3">
        {members.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">لا يوجد أفراد عائلة مسجلين تحت هذا الحساب بعد.</p>
        ) : (
          members.map((member) => (
            <div
              key={member.patientId}
              className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-800 text-slate-300 flex items-center justify-center text-xs font-bold">
                  {member.patientName.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-white">{member.patientName}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {member.familyRole || 'صاحب الحساب'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-500" />
                      {member.mobile || 'بدون هاتف'}
                    </span>
                    <span className="text-slate-600">•</span>
                    <span>كود: {member.patientId}</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
