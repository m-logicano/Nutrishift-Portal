import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { z } from 'zod';
import { UserRole } from '@/lib/auth/types';

export const authConfig: NextAuthConfig = {
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: { strategy: 'jwt' },

  callbacks: {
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
        if (!isLoggedIn) return false;
        const rawRole = (auth?.user as { role?: string })?.role;
        const rawKind = (auth?.user as { kind?: string })?.kind;
        const isStaff = rawKind === 'staff' || ['admin', 'receptionist', 'dietitian'].includes(rawRole || '');
        if (!isStaff) {
          return Response.redirect(new URL('/dashboard', nextUrl));
        }
        return true;
      }

      if (isPortalRoute) {
        if (!isLoggedIn) return false; // Redirect to /login
        const rawRole = (auth?.user as { role?: string })?.role;
        const rawKind = (auth?.user as { kind?: string })?.kind;
        const isStaff = rawKind === 'staff' || ['admin', 'receptionist', 'dietitian'].includes(rawRole || '');
        const patientId = (auth?.user as { patient_id?: string })?.patient_id;
        if (isStaff && !patientId) {
          return Response.redirect(new URL('/admin/dashboard', nextUrl));
        }
        return true;
      }

      if (isPaidContentRoute) {
        if (!isLoggedIn) return false;
        const role = (auth?.user as { role?: string })?.role;
        if (role !== 'paid' && role !== 'admin') {
          return Response.redirect(new URL('/pricing', nextUrl));
        }
        return true;
      }

      if (isLoggedIn && isAuthRoute) {
        const rawRole = (auth?.user as { role?: string })?.role;
        const rawKind = (auth?.user as { kind?: string })?.kind;
        const isStaff = rawKind === 'staff' || ['admin', 'receptionist', 'dietitian'].includes(rawRole || '');
        return Response.redirect(new URL(isStaff ? '/admin/dashboard' : '/dashboard', nextUrl));
      }

      return true;
    },

    async jwt({ token, user, account }) {
      if (account?.provider === 'google' && user?.email) {
        try {
          const { syncGoogleUserToERPAndGhost } = await import('@/lib/auth/google-sync');
          const nutriUser = await syncGoogleUserToERPAndGhost({
            email: user.email,
            name: user.name || undefined,
          });
          token.role = nutriUser.role || 'free';
          token.kind = nutriUser.kind || 'patient';
          token.staffRole = nutriUser.staffRole;
          token.tier = nutriUser.tier || 'free';
          token.patient_id = nutriUser.patient_id || '';
          token.customer_id = nutriUser.customer_id || '';
          token.ghost_member_id = nutriUser.ghost_member_id || '';
        } catch (e) {
          console.warn('[NextAuth JWT] Error syncing Google user to ERPNext:', e);
        }
      } else if (user) {
        const u = user as unknown as {
          role?: UserRole;
          kind?: string;
          staffRole?: string;
          tier?: string;
          patient_id?: string;
          customer_id?: string;
          erp_api_key?: string;
          erp_api_secret?: string;
          ghost_member_id?: string;
        };
        token.role = u.role || 'free';
        token.kind = u.kind || (['admin', 'receptionist', 'dietitian'].includes(u.role as string) ? 'staff' : 'patient');
        token.staffRole = u.staffRole;
        token.tier = u.tier;
        token.patient_id = u.patient_id || '';
        token.customer_id = u.customer_id || '';
        token.erp_api_key = u.erp_api_key || '';
        token.erp_api_secret = u.erp_api_secret || '';
        token.ghost_member_id = u.ghost_member_id || '';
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
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.sub as string) || '';
        (session.user as any).role = (token.role as UserRole) || 'free';
        (session.user as any).kind = token.kind || 'patient';
        (session.user as any).staffRole = token.staffRole;
        (session.user as any).tier = token.tier;
        (session.user as any).patient_id = (token.patient_id as string) || '';
        (session.user as any).customer_id = (token.customer_id as string) || '';
        (session.user as any).ghost_member_id = (token.ghost_member_id as string) || '';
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
