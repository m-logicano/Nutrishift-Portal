'use client';

import React from 'react';
import { UserCog, KeyRound, Mail, Phone, MapPin, Calendar, UserCheck, ShieldAlert } from 'lucide-react';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { getPortalProfileCopy } from '@/copy/portal-profile';
import type { PortalProfileSnapshot } from '@/modules/patients/domain/portal-profile.types';

export interface PortalAccountCardProps {
  snapshot: PortalProfileSnapshot;
  locale?: 'ar' | 'en';
  isDemoMode?: boolean;
  onEditProfile: () => void;
  onChangePassword: () => void;
}

interface FieldTileProps {
  label: string;
  value: string;
  dir?: 'ltr' | 'rtl';
  mono?: boolean;
}

function ProfileFieldTile({ label, value, dir, mono = false }: FieldTileProps) {
  return (
    <div className="rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] px-3.5 py-2.5">
      <span className="block text-[11.5px] font-bold text-[#56685E] mb-0.5">{label}</span>
      <strong
        dir={dir}
        className={`block text-[13.5px] font-extrabold text-[#1C3B2B] break-words ${
          mono ? 'font-mono tracking-wide' : ''
        }`}
      >
        {value}
      </strong>
    </div>
  );
}

function resolveDisplayValue(value: string | null | undefined, fallback: string): string {
  const clean = (value || '').trim();
  return clean || fallback;
}

/**
 * Displays the authenticated Customer or Patient account & demographic summary with edit actions.
 */
export function PortalAccountCard({
  snapshot,
  locale = 'ar',
  isDemoMode = false,
  onEditProfile,
  onChangePassword,
}: PortalAccountCardProps) {
  const copy = getPortalProfileCopy(locale).accountCard;
  const isPatient = snapshot.kind === 'patient';
  const fallback = copy.notProvided;

  const formattedLocation = [snapshot.city, snapshot.governorate, snapshot.country]
    .filter((part) => Boolean(part && part.trim()))
    .join('، ');

  const sexLabel = snapshot.sex ? copy.sexValues[snapshot.sex] : fallback;
  const maritalLabel = snapshot.maritalStatus
    ? copy.maritalStatusValues[snapshot.maritalStatus]
    : fallback;

  return (
    <div
      data-testid="portal-account-card"
      className="rounded-2xl bg-white border border-[#E6EAE7] shadow-xs overflow-hidden mb-6"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E6EAE7] bg-gradient-to-l from-[#F9F8F6] to-white flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1C3B2B]/8 text-[#1C3B2B] text-[11px] font-extrabold border border-[#C59B48]/35">
            <UserCheck className="w-3.5 h-3.5 text-[#C59B48]" aria-hidden="true" />
            <span>{isPatient ? copy.badgePatient : copy.badgeCustomer}</span>
          </div>
          <h3 className="text-lg font-extrabold text-[#1C3B2B] m-0">{copy.title}</h3>
          <p className="text-xs text-[#56685E] m-0">
            {isPatient ? copy.subtitlePatient : copy.subtitleCustomer}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDemoMode}
            onClick={onEditProfile}
            data-testid="portal-edit-profile-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C3B2B] hover:bg-[#12251B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-extrabold transition cursor-pointer shadow-xs"
          >
            <UserCog className="w-4 h-4 text-[#E7C67A]" aria-hidden="true" />
            <span>{copy.editProfileCta}</span>
          </button>

          <button
            type="button"
            disabled={isDemoMode}
            onClick={onChangePassword}
            data-testid="portal-change-password-btn"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F9F8F6] hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed text-[#1C3B2B] border border-[#C59B48]/45 text-xs font-extrabold transition cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#C59B48]" aria-hidden="true" />
            <span>{copy.changePasswordCta}</span>
          </button>
        </div>
      </div>

      {isDemoMode && (
        <div className="mx-5 mt-4 flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
          <ShieldAlert className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{copy.demoModeNotice}</span>
        </div>
      )}

      {/* Identity & Contact Grid */}
      <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <ProfileFieldTile label={copy.fields.fullName} value={resolveDisplayValue(snapshot.fullName, fallback)} />

        <div className="rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] px-3.5 py-2.5">
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#56685E] mb-0.5">
            <Mail className="w-3 h-3 text-[#C59B48]" aria-hidden="true" />
            <span>{copy.fields.email}</span>
          </span>
          <strong dir="ltr" className="block text-[13px] font-bold text-[#1C3B2B] font-mono break-all">
            {snapshot.email}
          </strong>
        </div>

        <div className="rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] px-3.5 py-2.5">
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#56685E] mb-0.5">
            <Phone className="w-3 h-3 text-[#C59B48]" aria-hidden="true" />
            <span>{copy.fields.mobile}</span>
          </span>
          <strong dir="ltr" className="block text-[13.5px] font-extrabold text-[#1C3B2B]">
            {resolveDisplayValue(snapshot.mobile, fallback)}
          </strong>
        </div>

        <div className="rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] px-3.5 py-2.5">
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#56685E] mb-0.5">
            <MapPin className="w-3 h-3 text-[#C59B48]" aria-hidden="true" />
            <span>{copy.fields.country}</span>
          </span>
          <strong className="block text-[13.5px] font-extrabold text-[#1C3B2B]">
            {resolveDisplayValue(formattedLocation, fallback)}
          </strong>
        </div>

        <ProfileFieldTile
          label={copy.fields.addressLine1}
          value={resolveDisplayValue(snapshot.addressLine1, fallback)}
        />

        {snapshot.customerId && (
          <ProfileFieldTile
            label={copy.fields.customerId}
            value={snapshot.customerId}
            dir="ltr"
            mono
          />
        )}

        {isPatient && (
          <>
            <div className="rounded-xl bg-[#F9F8F6] border border-[#E6EAE7] px-3.5 py-2.5">
              <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#56685E] mb-0.5">
                <Calendar className="w-3 h-3 text-[#C59B48]" aria-hidden="true" />
                <span>{copy.fields.dob}</span>
              </span>
              <strong dir="ltr" className="block text-[13.5px] font-extrabold text-[#1C3B2B]">
                {snapshot.dob ? formatDateDDMMYYYY(snapshot.dob) : fallback}
              </strong>
            </div>
            <ProfileFieldTile label={copy.fields.sex} value={sexLabel} />
            <ProfileFieldTile
              label={copy.fields.bloodGroup}
              value={resolveDisplayValue(snapshot.bloodGroup, fallback)}
              dir="ltr"
            />
            <ProfileFieldTile label={copy.fields.maritalStatus} value={maritalLabel} />
            <ProfileFieldTile
              label={copy.fields.occupation}
              value={resolveDisplayValue(snapshot.occupation, fallback)}
            />
          </>
        )}
      </div>
    </div>
  );
}
