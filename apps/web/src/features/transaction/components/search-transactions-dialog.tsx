import { useState } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  searchTransactions,
  signedAmount,
  transactionTitle,
} from '@/features/transaction/transaction.utils';
import { cn, formatSignedCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { Account } from '@/features/account/account.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

// Drawing thousands of rows would make typing lag.
const MAX_RESULTS = 50;

const dateFormatter = new Intl.DateTimeFormat(getLocale(), {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export function SearchTransactionsDialog({
  open,
  onOpenChange,
  account,
  transactions,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: Account;
  transactions: Transaction[];
  onSelect: (transaction: Transaction) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* anchored near the top, so a phone keyboard doesn't cover it */}
      <DialogContent className="top-[10%] translate-y-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="truncate pr-8">
            {m.search_title({ account: account.name })}
          </DialogTitle>
          <DialogDescription>{m.search_description()}</DialogDescription>
        </DialogHeader>
        {/* mounted with the dialog, so the query starts empty every time */}
        <SearchResults
          accountId={account.id}
          transactions={transactions}
          onSelect={(transaction) => {
            onSelect(transaction);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function SearchResults({
  accountId,
  transactions,
  onSelect,
}: {
  accountId: string;
  transactions: Transaction[];
  onSelect: (transaction: Transaction) => void;
}) {
  const [query, setQuery] = useState('');
  const matches = searchTransactions(transactions, query);
  // the list arrives newest first, so these are the latest ones
  const results = matches.slice(0, MAX_RESULTS);
  const count =
    matches.length > results.length
      ? m.search_count_limited({ shown: results.length, count: matches.length })
      : m.search_count({ count: matches.length });

  return (
    <Autocomplete.Root
      inline
      open
      mode="none"
      autoHighlight="always"
      keepHighlight
      items={results}
      value={query}
      onValueChange={setQuery}
    >
      <Autocomplete.Input
        render={<Input />}
        aria-label={m.search_label()}
        aria-expanded={results.length > 0}
        placeholder={m.search_placeholder()}
      />
      <Autocomplete.Status className="text-xs text-muted-foreground empty:hidden">
        {query.trim() && (results.length > 0 ? count : m.search_empty())}
      </Autocomplete.Status>
      <Autocomplete.List className="max-h-[50vh] overflow-y-auto empty:hidden">
        {(transaction: Transaction) => (
          <Autocomplete.Item
            key={`${transaction.id}-${transaction.type}`}
            value={transaction}
            onClick={() => onSelect(transaction)}
            className="group/result flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 data-highlighted:bg-accent data-highlighted:text-accent-foreground"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate">{transactionTitle(transaction)}</div>
              <div className="text-xs text-muted-foreground group-data-highlighted/result:text-accent-foreground">
                {dateFormatter.format(fromIsoDate(transaction.date))}
              </div>
            </div>
            <span
              className={cn(
                'font-medium whitespace-nowrap',
                transaction.type === 'income' && 'text-emerald-700 dark:text-emerald-400',
                transaction.type === 'expense' && 'text-red-700 dark:text-destructive',
              )}
            >
              {formatSignedCurrency(signedAmount(transaction, accountId))}
            </span>
          </Autocomplete.Item>
        )}
      </Autocomplete.List>
    </Autocomplete.Root>
  );
}
