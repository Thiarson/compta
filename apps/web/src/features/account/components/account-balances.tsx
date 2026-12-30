import { ChevronDownIcon } from 'lucide-react';

import { useAccount } from '@/features/account/account.hooks';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

function Balance({ amount }: { amount: number }) {
  return (
    <span className={cn('whitespace-nowrap tabular-nums', amount < 0 && 'text-destructive')}>
      {formatCurrency(amount)}
    </span>
  );
}

export function AccountBalances() {
  const { data: accounts } = useAccount();
  const { data: transactions } = useTransactions();
  // better no amount than a wrong zero
  if (!accounts?.length || !transactions) return null;

  if (accounts.length === 1) {
    return (
      <p className="flex min-h-10 items-center justify-between gap-3 px-3 text-base">
        <span className="truncate">{accounts[0].name}</span>
        <strong className="font-semibold">
          <Balance amount={balanceOf(accounts, transactions)} />
        </strong>
      </p>
    );
  }

  return (
    <details className="group text-base">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded-lg px-3 hover:bg-background/60 [&::-webkit-details-marker]:hidden">
        {m.accounts()}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 transition-transform group-open:rotate-180"
        />
        <strong className="ml-auto font-semibold">
          <Balance amount={balanceOf(accounts, transactions)} />
        </strong>
      </summary>
      <ul aria-label={m.accounts()} className="flex flex-col gap-1.5 px-3 pt-1 pb-2">
        {accounts.map((account) => (
          <li key={account.id} className="flex justify-between gap-3">
            <span className="truncate text-muted-foreground">{account.name}</span>
            <Balance amount={balanceOf([account], transactions)} />
          </li>
        ))}
      </ul>
    </details>
  );
}
