'use server';

import { revalidatePath } from 'next/cache';
import {
  startImpersonation,
  exitImpersonation,
  getActiveImpersonationSession,
} from '@/modules/auth/application/impersonation.service';
import {
  StartImpersonationInput,
  StartImpersonationSchema,
} from '@/modules/auth/domain/impersonation.types';

export async function startImpersonationAction(input: StartImpersonationInput) {
  const parsed = StartImpersonationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: 'بيانات طلب المحاكاة غير صالحة',
    };
  }

  const res = await startImpersonation(parsed.data);
  if (res.success) {
    revalidatePath('/admin');
  }
  return res;
}

export async function exitImpersonationAction() {
  const res = await exitImpersonation();
  if (res.success) {
    revalidatePath('/admin');
  }
  return res;
}

export async function getActiveImpersonationAction() {
  return await getActiveImpersonationSession();
}
