import { redirect } from 'next/navigation';

interface Props {
  searchParams?: Promise<{
    tab?: string;
  }>;
}

export default async function FinancialRootPage({ searchParams }: Props) {
  const resolved = searchParams ? await searchParams : undefined;
  const tab = resolved?.tab;

  if (tab === 'payments') redirect('/admin/financial/payments');
  if (tab === 'refunds') redirect('/admin/financial/refunds');
  if (tab === 'closeout') redirect('/admin/financial/closeout');
  if (tab === 'insurance') redirect('/admin/financial/insurance');
  if (tab === 'accruals') redirect('/admin/financial/accruals');

  redirect('/admin/financial/invoices');
}
