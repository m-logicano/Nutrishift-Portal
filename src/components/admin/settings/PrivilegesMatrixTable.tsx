'use client';

import React, { useState, useTransition } from 'react';
import {
  PERMISSION_DOMAINS,
  PERMISSION_DEFINITIONS,
  SUPER_ADMIN_ROLE_ID,
  type PermissionKey,
} from '@/config/permissions';
import {
  DOMAIN_LABELS,
  RISK_LEVEL_LABELS,
  PERMISSION_COPY,
  SETTINGS_COPY,
} from '@/copy/settings';
import { RolePoliciesRegistry, RolePolicy } from '@/modules/auth/domain/permissions.types';
import { updateRolePolicyAction } from '@/modules/auth/application/role-policies.action';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import {
  ShieldCheck,
  Save,
  RotateCcw,
  Lock,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

interface PrivilegesMatrixTableProps {
  initialRegistry: RolePoliciesRegistry;
}

export function PrivilegesMatrixTable({ initialRegistry }: PrivilegesMatrixTableProps) {
  const [registry, setRegistry] = useState<RolePoliciesRegistry>(initialRegistry);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('receptionist');
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const roles = Object.values(registry);
  const activeRole = registry[selectedRoleId] || roles[0];
  const isSuperAdminRole = activeRole?.roleId === SUPER_ADMIN_ROLE_ID;

  const handleToggle = (permissionKey: PermissionKey) => {
    if (!activeRole) return;

    // SuperAdmin holds all permissions immutably across every domain (Spec 023)
    if (activeRole.roleId === SUPER_ADMIN_ROLE_ID) {
      setFeedback({
        type: 'error',
        message: SETTINGS_COPY.privileges.superAdminImmutableFeedback,
      });
      return;
    }

    const currentPerms = new Set<PermissionKey>(activeRole.permissions);
    if (currentPerms.has(permissionKey)) {
      currentPerms.delete(permissionKey);
    } else {
      currentPerms.add(permissionKey);
    }

    const updatedRole: RolePolicy = {
      ...activeRole,
      permissions: Array.from(currentPerms),
    };

    setRegistry((prev) => ({
      ...prev,
      [activeRole.roleId]: updatedRole,
    }));
    setFeedback(null);
  };

  const handleSave = () => {
    if (!activeRole) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await updateRolePolicyAction({
        roleId: activeRole.roleId,
        permissions: activeRole.permissions,
      });

      if (result.success && result.data) {
        setRegistry((prev) => ({
          ...prev,
          [activeRole.roleId]: result.data!,
        }));
        setFeedback({
          type: 'success',
          message: `تم تحديث وحفظ صلاحيات دور [${activeRole.title}] بنجاح`,
        });
      } else {
        setFeedback({
          type: 'error',
          message: result.error || 'حدث خطأ أثناء حفظ التعديلات',
        });
      }
    });
  };

  const handleResetToInitial = () => {
    setRegistry(initialRegistry);
    setFeedback(null);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Role Selector Header */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-purple-600" />
              <span>اختر الدور الوظيفي لتعديل صلاحياته</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              حدد الدور لمعاينة وتعديل الصلاحيات الممنوحة له عبر جميع أقسام المنظومة
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetToInitial}
              disabled={isPending || isSuperAdminRole}
              className="text-xs gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة تعيين</span>
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={isPending || isSuperAdminRole}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs gap-1.5 font-bold shadow-xs"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
            </Button>
          </div>
        </div>

        {/* Roles Pill Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar">
          {roles.map((role) => {
            const isSelected = role.roleId === selectedRoleId;
            return (
              <button
                key={role.roleId}
                type="button"
                onClick={() => {
                  setSelectedRoleId(role.roleId);
                  setFeedback(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                  isSelected
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200/80'
                }`}
              >
                <span>{role.title}</span>
                <span className="mr-2 text-[10px] opacity-80">
                  ({role.permissions.length})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Super Admin Immutable Notice */}
      {isSuperAdminRole && (
        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 flex items-center gap-2.5 text-xs font-medium">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{SETTINGS_COPY.privileges.superAdminImmutableBanner}</span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-xs font-medium animate-in fade-in duration-200 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Domain Categories Accordions */}
      <div className="space-y-5">
        {PERMISSION_DOMAINS.map((domain) => {
          const domainMeta = DOMAIN_LABELS[domain];
          const domainPerms = (Object.keys(PERMISSION_DEFINITIONS) as PermissionKey[]).filter(
            (key) => PERMISSION_DEFINITIONS[key].domain === domain
          );

          const grantedCount = domainPerms.filter((key) =>
            activeRole.permissions.includes(key)
          ).length;

          return (
            <Card key={domain} className="border-slate-200/90 shadow-2xs overflow-hidden">
              <CardHeader className="bg-slate-50/70 border-b border-slate-100 py-3.5 px-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <span>{domainMeta.title}</span>
                    <Badge variant="outline" className="text-[10px] px-2 py-0">
                      {grantedCount} من {domainPerms.length} مفعلة
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500 mt-0.5">
                    {domainMeta.description}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="p-0 divide-y divide-slate-100">
                {domainPerms.map((permKey) => {
                  const def = PERMISSION_DEFINITIONS[permKey];
                  const copy = PERMISSION_COPY[permKey];
                  const riskMeta = RISK_LEVEL_LABELS[def.risk];
                  const isGranted = isSuperAdminRole || activeRole.permissions.includes(permKey);
                  const isLocked = isSuperAdminRole;

                  return (
                    <div
                      key={permKey}
                      className="p-3.5 hover:bg-slate-50/50 transition flex items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{copy.title}</span>
                          <Badge
                            variant={riskMeta.badgeVariant}
                            className="text-[10px] px-1.5 py-0"
                          >
                            {riskMeta.label}
                          </Badge>
                          {isLocked && (
                            <span className="text-[10px] text-amber-600 flex items-center gap-0.5 font-bold">
                              <Lock className="w-3 h-3" />
                              <span>{SETTINGS_COPY.privileges.superAdminLockedBadge}</span>
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">{copy.description}</p>
                        <code className="text-[10px] text-slate-400 font-mono" dir="ltr">
                          {permKey}
                        </code>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        <Switch
                          checked={isGranted}
                          disabled={isLocked || isPending}
                          onCheckedChange={() => handleToggle(permKey)}
                          aria-label={`تفعيل صلاحية ${copy.title}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
