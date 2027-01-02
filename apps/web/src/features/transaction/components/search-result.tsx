import { BriefcaseIcon, TagIcon, WalletIcon, type LucideIcon } from 'lucide-react';

import { SignedAmount } from '@/features/transaction/components/signed-amount';
import {
  matchesAmount,
  shownLines,
  splitMatches,
  type TransactionDetails,
} from '@/features/transaction/transaction.match';
import { dateLocale } from '@/lib/dates';
import { formatCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ReactNode } from 'react';

const dateFormatter = new Intl.DateTimeFormat(dateLocale, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export function SearchResult({ details, words }: { details: TransactionDetails; words: string[] }) {
  const { transaction, title, account, category, activity, lines } = details;
  const { shown, hidden } = shownLines(details, words);
  const fees =
    transaction.type === 'transfer' ? lines.reduce((total, { amount }) => total + amount, 0) : 0;

  return (
    <>
      <div className="flex items-baseline gap-3">
        <div className="min-w-0 flex-1 font-semibold wrap-anywhere">
          <Matches text={title} words={words} />
        </div>
        <Mark isMatch={matchesAmount(transaction.amount, words)}>
          <SignedAmount transaction={transaction} />
        </Mark>
      </div>
      <div className="text-sm text-muted-foreground group-data-highlighted/result:text-accent-foreground">
        <div className="flex flex-wrap gap-x-4 gap-y-0.5">
          <span>{dateFormatter.format(fromIsoDate(transaction.date))}</span>
          <Detail icon={WalletIcon} label={m.account()} text={account} words={words} />
          {category && <Detail icon={TagIcon} label={m.category()} text={category} words={words} />}
          {activity && (
            <Detail icon={BriefcaseIcon} label={m.activity()} text={activity} words={words} />
          )}
          {fees > 0 && <span>{m.search_fees({ amount: formatCurrency(fees) })}</span>}
        </div>
        {shown.length > 0 && (
          <div className="mt-1 flex flex-col gap-0.5 border-l-2 pl-3">
            {shown.map(({ description, category, amount }, index) => (
              <div key={index} className="wrap-anywhere">
                <Matches
                  text={description ? `${description} (${category})` : category}
                  words={words}
                />{' '}
                <Mark isMatch={matchesAmount(amount, words)}>
                  <span className="whitespace-nowrap tabular-nums">{formatCurrency(amount)}</span>
                </Mark>
              </div>
            ))}
            {hidden > 0 && <div>{m.search_more_lines({ count: hidden })}</div>}
          </div>
        )}
      </div>
    </>
  );
}

function Detail({
  icon: Icon,
  label,
  text,
  words,
}: {
  icon: LucideIcon;
  label: string;
  text: string;
  words: string[];
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 wrap-anywhere">
        <span className="sr-only">{label} </span>
        <Matches text={text} words={words} />
      </span>
    </span>
  );
}

function Matches({ text, words }: { text: string; words: string[] }) {
  return splitMatches(text, words).map((part, index) => (
    <Mark key={index} isMatch={part.isMatch}>
      {part.text}
    </Mark>
  ));
}

function Mark({ isMatch, children }: { isMatch: boolean; children: ReactNode }) {
  return isMatch ? (
    <mark className="rounded-sm bg-primary/20 text-foreground">{children}</mark>
  ) : (
    children
  );
}
