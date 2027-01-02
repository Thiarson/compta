import { useState } from 'react';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { ArrowRightIcon } from 'lucide-react';
import { Link } from '@tanstack/react-router';

import { useAppActions } from '@/components/layout/app-actions';
import { buttonVariants } from '@/components/ui/button-variants';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SearchResult } from '@/features/transaction/components/search-result';
import { useTransactionDetails } from '@/features/transaction/hooks/use-transaction-details';
import {
  matchesWords,
  toWords,
  type TransactionDetails,
} from '@/features/transaction/transaction.match';
import { summarizeTransactions } from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn, formatSignedCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const MAX_RESULTS = 10;

export function SearchTransactionsDialog({
  initialQuery,
  open,
  onOpenChange,
}: {
  initialQuery: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { openDay } = useAppActions();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-4 rounded-none max-md:px-4 max-md:pt-5 max-md:pb-4 sm:max-w-none md:top-[10%] md:left-1/2 md:h-auto md:max-h-[80dvh] md:max-w-2xl md:-translate-x-1/2 md:rounded-xl">
        <DialogHeader>
          <DialogTitle>{m.search_title()}</DialogTitle>
          <DialogDescription className="sr-only">{m.search_description()}</DialogDescription>
        </DialogHeader>
        <SearchResults
          initialQuery={initialQuery}
          onClose={() => onOpenChange(false)}
          onSelect={(date) => {
            onOpenChange(false);
            openDay(date);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function SearchResults({
  initialQuery,
  onClose,
  onSelect,
}: {
  initialQuery: string;
  onClose: () => void;
  onSelect: (date: string) => void;
}) {
  const details = useTransactionDetails();
  const isMobile = useIsMobile();
  const [query, setQuery] = useState(initialQuery);

  const words = toWords(query);
  const matches = words.length > 0 ? details.filter((item) => matchesWords(item, words)) : [];
  // the list arrives newest first, so these are the latest ones
  const results = matches.slice(0, MAX_RESULTS);
  const { income, expense } = summarizeTransactions(matches.map(({ transaction }) => transaction));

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
        className="shrink-0"
      />
      <Autocomplete.Status className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
        {words.length === 0 ? (
          m.search_hint()
        ) : matches.length === 0 ? (
          m.search_empty()
        ) : (
          <>
            <span className="mr-auto max-md:w-full">
              {m.search_count({ count: matches.length })}
            </span>
            {income > 0 && (
              <span className="tabular-nums">
                {m.money_in()} {formatSignedCurrency(income)}
              </span>
            )}
            {expense > 0 && (
              <span className="tabular-nums">
                {m.money_out()} {formatSignedCurrency(-expense)}
              </span>
            )}
          </>
        )}
      </Autocomplete.Status>
      <Autocomplete.List className="-mx-2 min-h-0 overflow-y-auto empty:hidden">
        {(details: TransactionDetails) => (
          <Autocomplete.Item
            key={`${details.transaction.id}-${details.transaction.type}`}
            value={details}
            onClick={() => onSelect(details.transaction.date)}
            className="group/result cursor-pointer rounded-md px-2 py-2.5 data-highlighted:bg-accent data-highlighted:text-accent-foreground"
          >
            <SearchResult details={details} words={words} />
          </Autocomplete.Item>
        )}
      </Autocomplete.List>
      {matches.length > 0 && (
        <Link
          to="/transactions"
          search={{ period: 'all', q: query.trim() }}
          // on a phone, it takes the history entry of this dialog
          replace={isMobile}
          onClick={onClose}
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          {m.search_see_all()}
          <ArrowRightIcon />
        </Link>
      )}
    </Autocomplete.Root>
  );
}
