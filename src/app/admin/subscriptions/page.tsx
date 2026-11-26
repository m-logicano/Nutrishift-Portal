import { redirect } from 'next/navigation';

export default function SubscriptionsRootPage() {
  redirect('/admin/subscriptions/pending');
}
