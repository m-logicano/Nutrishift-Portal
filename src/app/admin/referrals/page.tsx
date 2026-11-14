import { redirect } from 'next/navigation';

export default function ReferralsRootPage() {
  redirect('/admin/referrals/outbound');
}
