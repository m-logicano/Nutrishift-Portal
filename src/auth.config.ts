import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { z } from 'zod';
import { UserRole, UserKind, PatientTier } from '@/lib/auth/types';
import { isStaffRoleId } from '@/config/permissions';
import { buildLoginRedirectUrl, resolveSafeCallbackPath } from '@/lib/auth/callback-url';

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: { strategy: 'jwt' },

  callbacks: {
    async signIn({ account, user }) {
      if (account?.provider === 'google' && user?.email) {
        try {
          const { isPortalAccountRevoked } = await import('@/modules/auth/infrastructure/portal-revocation.repo');
          const { checkERPNextStaffRole } = await import('@/lib/auth/erpnext-login');
          const emailLower = user.email.trim().toLowerCase();
          const staffRole = await checkERPNextStaffRole(emailLower);
          if (!staffRole && (await isPortalAccountRevoked([emailLower]))) {
            return '/login?reason=account_disabled';
          }
        } catch (err) {
          console.warn('[NextAuth signIn] Google revocation check notice:', err);
        }
      }
      return true;
    },

    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const pathname = nextUrl.pathname;

      const isAdminRoute = pathname.startsWith('/admin');
      const isPortalRoute =
        pathname.startsWith('/dashboard') ||
        pathname.startsWith('/appointments') ||
        pathname.startsWith('/diet-plan') ||
        pathname.startsWith('/measurements') ||
        pathname.startsWith('/settings');

      const isPaidContentRoute = pathname.startsWith('/content');
      const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/register');

      if (isAdminRoute) {
        if (!isLoggedIn) return Response.redirect(buildLoginRedirectUrl(nextUrl));
        const rawRole = (auth?.user as { role?: string })?.role;
        const rawKind = (auth?.user as { kind?: string })?.kind;
        const isStaff = rawKind === 'staff' || isStaffRoleId(rawRole);
        if (!isStaff) {
          return Response.redirect(new URL('/dashboard', nextUrl));
        }
        return true;
      }

      if (isPortalRoute) {
        if (!isLoggedIn) return Response.redirect(buildLoginRedirectUrl(nextUrl));
        const rawRole = (auth?.user as { role?: string })?.role;
        const rawKind = (auth?.user as { kind?: string })?.kind;
        const isStaff = rawKind === 'staff' || isStaffRoleId(rawRole);
        const patientId = (auth?.user as { patient_id?: string })?.patient_id;
        if (isStaff && !patientId) {
          return Response.redirect(new URL('/admin/dashboard', nextUrl));
        }
        return true;
      }

      if (isPaidContentRoute) {
        if (!isLoggedIn) return Response.redirect(buildLoginRedirectUrl(nextUrl));
        const role = (auth?.user as { role?: string })?.role;
        if (role !== 'paid' && role !== 'admin') {
          return Response.redirect(new URL('/pricing', nextUrl));
        }
        return true;
      }

      if (isLoggedIn && isAuthRoute) {
        const disabledReason = nextUrl.searchParams.get('reason') === 'account_disabled';
        if (disabledReason) {
          return true;
        }
        const rawRole = (auth?.user as { role?: string })?.role;
        const rawKind = (auth?.user as { kind?: string })?.kind;
        const isStaff = rawKind === 'staff' || isStaffRoleId(rawRole);
        const safeCallback = resolveSafeCallbackPath(
          nextUrl.searchParams.get('callbackUrl'),
          nextUrl.origin
        );
        const canAccessCallback =
          safeCallback !== null && (isStaff || !safeCallback.startsWith('/admin'));
        const destination = canAccessCallback
          ? safeCallback
          : isStaff
          ? '/admin/dashboard'
          : '/dashboard';
        return Response.redirect(new URL(destination, nextUrl.origin));
      }

      return true;
    },

    async jwt({ token, user, account, trigger, session }) {
      if (trigger === 'update' && session && typeof (session as { name?: unknown }).name === 'string') {
        const updatedName = (session as { name: string }).name.trim();
        if (updatedName) {
          token.name = updatedName;
        }
      }

      if (account?.provider === 'google' && user?.email) {
        try {
          const { syncGoogleUserToERPAndGhost } = await import('@/lib/auth/google-sync');
          const nutriUser = await syncGoogleUserToERPAndGhost({
            email: user.email,
            name: user.name || undefined,
          });
          token.role = nutriUser.role || 'customer';
          token.kind = nutriUser.kind || (nutriUser.patient_id ? 'patient' : 'customer');
          token.staffRole = nutriUser.staffRole;
          token.tier = nutriUser.tier || 'free';
          token.patient_id = nutriUser.patient_id || '';
          token.customer_id = nutriUser.customer_id || '';
          token.ghost_member_id = nutriUser.ghost_member_id || '';
        } catch (e) {
          console.warn('[NextAuth JWT] Error syncing Google user to ERPNext:', e);
        }
      } else if (user) {
        token.role = user.role || 'customer';
        token.kind =
          user.kind ||
          (isStaffRoleId(user.role as string) ? 'staff' : user.patient_id ? 'patient' : 'customer');
        token.staffRole = user.staffRole;
        token.tier = user.tier;
        token.patient_id = user.patient_id || '';
        token.customer_id = user.customer_id || '';
        token.erp_api_key = user.erp_api_key || '';
        token.erp_api_secret = user.erp_api_secret || '';
        token.ghost_member_id = user.ghost_member_id || '';
      }

      // Automatically upgrade active sessions if user has staff roles in ERPNext
      if (!user && token.email && token.kind !== 'staff') {
        try {
          const { checkERPNextStaffRole } = await import('@/lib/auth/erpnext-login');
          const staffRole = await checkERPNextStaffRole(token.email as string);
          if (staffRole) {
            token.kind = 'staff';
            token.staffRole = staffRole;
            token.role = staffRole;
          }
        } catch (e) {
          console.warn('[NextAuth JWT] Staff role auto-upgrade check failed:', e);
        }
      }

      // Automatically upgrade customer session if they applied as patient in ERPNext,
      // or force server-verified re-sync when triggered via POST /api/auth/session update.
      const shouldSyncPatientIdentity =
        Boolean(token.email) &&
        token.kind !== 'staff' &&
        ((!user && !token.patient_id) || trigger === 'update');

      if (shouldSyncPatientIdentity) {
        try {
          const { resolvePatientByIdentifier } = await import('@/lib/erpnext/services');
          const { patient, customer } = await resolvePatientByIdentifier(token.email as string, { skipCache: true });
          if (patient && (patient.status || '').trim().toLowerCase() !== 'disabled') {
            const rawTier = patient.custom_subscription_tier?.toLowerCase().trim();
            const tier = (rawTier && ['vip', 'starter', 'intensive', 'elite'].includes(rawTier))
              ? rawTier
              : 'free';
            token.patient_id = patient.name;
            token.kind = 'patient';
            token.tier = tier as PatientTier;
            token.role = tier as UserRole;
          }
          if (customer && !token.customer_id) {
            token.customer_id = customer.name;
          }
        } catch (e) {
          console.warn('[NextAuth JWT] Patient auto-upgrade check failed:', e);
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.sub as string) || '';
        session.user.role = (token.role as UserRole) || 'customer';
        session.user.kind = (token.kind as UserKind) || (token.patient_id ? 'patient' : 'customer');
        session.user.staffRole = token.staffRole;
        session.user.tier = token.tier;
        session.user.patient_id = (token.patient_id as string) || '';
        session.user.customer_id = (token.customer_id as string) || '';
        session.user.ghost_member_id = (token.ghost_member_id as string) || '';
      }
      return session;
    },
  },

  providers: [
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
          Google({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
          }),
        ]
      : []),
    Credentials({
      id: 'google-token',
      name: 'Google Token',
      credentials: {
        token: { label: 'Token', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.token || typeof credentials.token !== 'string') return null;

        const { verifyGoogleTokenAndSync } = await import('@/lib/auth/google-sync');
        const user = await verifyGoogleTokenAndSync(credentials.token);
        if (!user) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          kind: user.kind,
          staffRole: user.staffRole,
          tier: user.tier,
          patient_id: user.patient_id,
          customer_id: user.customer_id,
          erp_api_key: user.erp_api_key,
          erp_api_secret: user.erp_api_secret,
          ghost_member_id: user.ghost_member_id,
        };
      },
    }),
    Credentials({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const credentialsSchema = z.object({
          email: z.string().min(3), // Supports both email and phone number
          password: z.string().min(1),
        });

        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        // Dynamic import keeps auth.config.ts edge-compatible
        const { loginWithERPNext } = await import('@/lib/auth/erpnext-login');
        const user = await loginWithERPNext(parsed.data.email, parsed.data.password);
        if (!user) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          kind: user.kind,
          staffRole: user.staffRole,
          tier: user.tier,
          patient_id: user.patient_id,
          customer_id: user.customer_id,
          erp_api_key: user.erp_api_key,
          erp_api_secret: user.erp_api_secret,
          ghost_member_id: user.ghost_member_id,
        };
      },
    }),
  ],
};
