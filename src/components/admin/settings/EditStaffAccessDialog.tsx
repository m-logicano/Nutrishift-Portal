'use client';

import React, { useMemo, useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertTriangle, Loader2, UserCheck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  isStaffRoleId,
  PERMISSION_DEFINITIONS,
  PERMISSION_DOMAINS,
  PERMISSION_KEYS,
  RESTRICTED_IMPERSONATION_PERMISSIONS,
  STAFF_ROLE_IDS,
  SUPER_ADMIN_ROLE_ID,
  type PermissionKey,
} from '@/config/permissions';
import { DOMAIN_LABELS, PERMISSION_COPY, ROLE_LABELS } from '@/copy/settings';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import type { RolePoliciesRegistry } from '@/modules/auth/domain/permissions.types';
import type { StaffUserItem } from '@/modules/auth/domain/staff-directory.types';
import { assignStaffRoleAction } from '@/modules/auth/application/staff-roles.action';

export interface EditStaffAccessDialogProps {
  readonly member: StaffUserItem | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onSaved: (updated: {
    userId: string;
    roleId: string;
    customGranted: PermissionKey[];
    customRevoked: PermissionKey[];
  }) => void;
  readonly onError: (message: string) => void;
  readonly rolePolicies: RolePoliciesRegistry;
  readonly actorRoleId?: string;
  readonly actorPermissions?: readonly PermissionKey[];
  readonly locale?: StaffCopyLocale;
}

type OverrideState = 'inherit' | 'grant' | 'revoke';

function buildEditAccessFormSchema(roleRequiredMsg: string) {
  return z.object({
    roleId: z
      .string()
      .trim()
      .refine((val) => isStaffRoleId(val), { message: roleRequiredMsg }),
  });
}

function EditStaffAccessForm({
  member,
  onOpenChange,
  onSaved,
  onError,
  rolePolicies,
  actorRoleId,
  actorPermissions,
  locale = 'ar',
}: Omit<EditStaffAccessDialogProps, 'member'> & { readonly member: StaffUserItem }) {
  const copy = getStaffManagementCopy(locale);
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [grantedSet, setGrantedSet] = useState<Set<PermissionKey>>(
    () => new Set(member.customGranted)
  );
  const [revokedSet, setRevokedSet] = useState<Set<PermissionKey>>(
    () => new Set(member.customRevoked)
  );

  const schema = useMemo(
    () => buildEditAccessFormSchema(copy.validation.roleRequired),
    [copy.validation.roleRequired]
  );

  const form = useForm<{ roleId: string }>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: {
      roleId: isStaffRoleId(member.roleId) ? member.roleId : '',
    },
  });

  const watchedRoleId = useWatch({ control: form.control, name: 'roleId' });
  const actorIsSuperAdmin = actorRoleId === SUPER_ADMIN_ROLE_ID;
  const currentMemberRoleId = member.roleId;

  const roleOptions = useMemo(() => {
    const keys = new Set<string>([...STAFF_ROLE_IDS]);
    for (const id of Object.keys(rolePolicies)) {
      if (isStaffRoleId(id)) {
        keys.add(id);
      }
    }
    return Array.from(keys)
      .filter((id) => actorIsSuperAdmin || id !== SUPER_ADMIN_ROLE_ID || id === currentMemberRoleId)
      .map((id) => ({
        roleId: id,
        title: rolePolicies[id]?.title || ROLE_LABELS[id]?.title || id,
      }));
  }, [rolePolicies, actorIsSuperAdmin, currentMemberRoleId]);

  const grantablePermissionSet = useMemo(() => {
    if (actorIsSuperAdmin) return new Set<PermissionKey>(PERMISSION_KEYS);
    const restricted = new Set<PermissionKey>(RESTRICTED_IMPERSONATION_PERMISSIONS);
    const allowed = actorPermissions ?? [];
    return new Set<PermissionKey>(allowed.filter((k) => !restricted.has(k)));
  }, [actorIsSuperAdmin, actorPermissions]);

  const roleBasePermissions = useMemo(
    () => new Set<PermissionKey>((watchedRoleId ? rolePolicies[watchedRoleId]?.permissions : []) || []),
    [rolePolicies, watchedRoleId]
  );

  const setPermissionOverride = (key: PermissionKey, next: OverrideState): void => {
    const nextGranted = new Set(grantedSet);
    const nextRevoked = new Set(revokedSet);
    nextGranted.delete(key);
    nextRevoked.delete(key);

    if (next === 'grant') nextGranted.add(key);
    if (next === 'revoke') nextRevoked.add(key);

    setGrantedSet(nextGranted);
    setRevokedSet(nextRevoked);
  };

  const onSubmit = form.handleSubmit((data) => {
    setServerError(null);
    const customGranted = Array.from(grantedSet);
    const customRevoked = Array.from(revokedSet);

    startTransition(async () => {
      const res = await assignStaffRoleAction({
        userId: member.userId,
        roleId: data.roleId as (typeof STAFF_ROLE_IDS)[number],
        customGranted,
        customRevoked,
      });

      if (res.success) {
        onSaved({ userId: member.userId, roleId: data.roleId, customGranted, customRevoked });
        onOpenChange(false);
      } else {
        const message = res.error || copy.editAccessDialog.saveErrorFallback;
        setServerError(message);
        onError(message);
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="p-6 space-y-5 overflow-y-auto flex-1">
        {serverError && (
          <div
            role="alert"
            className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 flex items-start gap-2 text-xs font-medium"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#1C3B2B]">{copy.editAccessDialog.roleLabel}</label>
          <Controller
            control={form.control}
            name="roleId"
            render={({ field }) => (
              <select
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                className="w-full text-xs rounded-xl border border-slate-200 bg-[#F9F8F6] focus:bg-white p-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20 focus:border-[#1C3B2B]"
              >
                <option value="">{copy.editAccessDialog.rolePlaceholder}</option>
                {roleOptions.map((opt) => (
                  <option key={opt.roleId} value={opt.roleId}>
                    {opt.title}
                  </option>
                ))}
              </select>
            )}
          />
          {form.formState.errors.roleId && (
            <p role="alert" className="text-[11px] font-semibold text-rose-600">
              {form.formState.errors.roleId.message}
            </p>
          )}
        </div>

        <div className="space-y-3">
          <div>
            <div className="text-xs font-extrabold text-[#1C3B2B]">
              {copy.editAccessDialog.overridesTitle}
            </div>
            <p className="text-[11px] text-slate-500">{copy.editAccessDialog.overridesHint}</p>
          </div>

          <div className="space-y-3">
            {PERMISSION_DOMAINS.map((domain) => {
              const domainKeys = PERMISSION_KEYS.filter(
                (k) => PERMISSION_DEFINITIONS[k].domain === domain
              );
              return (
                <div
                  key={domain}
                  className="rounded-2xl border border-slate-200/90 bg-[#F9F8F6]/70 overflow-hidden"
                >
                  <div className="px-3.5 py-2 bg-slate-100/80 border-b border-slate-200/80 text-xs font-extrabold text-[#1C3B2B]">
                    {DOMAIN_LABELS[domain].title}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {domainKeys.map((permKey) => {
                      const state: OverrideState = grantedSet.has(permKey)
                        ? 'grant'
                        : revokedSet.has(permKey)
                        ? 'revoke'
                        : 'inherit';
                      const inheritedAllowed = roleBasePermissions.has(permKey);

                      return (
                        <div
                          key={permKey}
                          className="px-3.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white/80"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-800">
                              {PERMISSION_COPY[permKey]?.title || permKey}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {permKey} • {inheritedAllowed ? '✓ Role' : '✗ Role'}
                            </div>
                          </div>

                          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 shrink-0">
                            {(['inherit', 'grant', 'revoke'] as const).map((choice) => {
                              const active = state === choice;
                              const grantBlocked =
                                choice === 'grant' && !grantablePermissionSet.has(permKey);
                              const label =
                                choice === 'inherit'
                                  ? copy.editAccessDialog.overrideInherit
                                  : choice === 'grant'
                                  ? copy.editAccessDialog.overrideGrant
                                  : copy.editAccessDialog.overrideRevoke;
                              const activeCls =
                                choice === 'grant'
                                  ? 'bg-emerald-600 text-white'
                                  : choice === 'revoke'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-[#1C3B2B] text-white';

                              return (
                                <button
                                  key={choice}
                                  type="button"
                                  disabled={grantBlocked}
                                  onClick={() => setPermissionOverride(permKey, choice)}
                                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
                                    grantBlocked
                                      ? 'opacity-40 cursor-not-allowed text-slate-400'
                                      : active
                                      ? `${activeCls} cursor-pointer`
                                      : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-6 py-4 bg-white shrink-0">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isPending}
          className="text-xs"
        >
          {copy.editAccessDialog.cancelBtn}
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold gap-1.5"
        >
          {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{isPending ? copy.editAccessDialog.savingBtn : copy.editAccessDialog.saveBtn}</span>
        </Button>
      </div>
    </form>
  );
}

export function EditStaffAccessDialog({
  member,
  onOpenChange,
  onSaved,
  onError,
  rolePolicies,
  actorRoleId,
  actorPermissions,
  locale = 'ar',
}: EditStaffAccessDialogProps): React.ReactElement | null {
  const copy = getStaffManagementCopy(locale);
  if (!member) return null;

  return (
    <Dialog.Root open={Boolean(member)} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          dir={locale === 'en' ? 'ltr' : 'rtl'}
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-2xl max-h-[88vh] flex flex-col bg-white rounded-[24px] shadow-2xl z-50 border border-slate-200 ring-1 ring-[#C59B48]/25 overflow-hidden"
        >
          <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-4 text-white flex items-center justify-between shrink-0">
            <div>
              <Dialog.Title className="text-base font-extrabold flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#E7C67A]" />
                <span>{copy.editAccessDialog.title}</span>
              </Dialog.Title>
              <Dialog.Description className="text-xs text-emerald-100/85 mt-0.5">
                {copy.editAccessDialog.subtitle(member.fullName)}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={copy.editAccessDialog.cancelBtn}
                className="p-1.5 rounded-lg text-emerald-100 hover:bg-white/15 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="h-[2px] w-full bg-gradient-to-l from-[#C59B48] via-[#E7C67A]/60 to-transparent shrink-0" />

          <EditStaffAccessForm
            key={member.userId}
            member={member}
            onOpenChange={onOpenChange}
            onSaved={onSaved}
            onError={onError}
            rolePolicies={rolePolicies}
            actorRoleId={actorRoleId}
            actorPermissions={actorPermissions}
            locale={locale}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
