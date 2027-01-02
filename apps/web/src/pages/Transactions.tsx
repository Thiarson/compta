import { useState } from 'react';
import { DownloadIcon, EllipsisIcon } from 'lucide-react';
import { getRouteApi } from '@tanstack/react-router';

import { LoadError } from '@/components/errors/load-error';
import { ItemSelect } from '@/components/item-select';
import { PageHeader } from '@/components/layout/page-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Panel } from '@/components/ui/panel';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { activityFilter } from '@/features/activity/activity.utils';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { useCategories } from '@/features/category/category.hooks';
import { CategorySelect } from '@/features/category/components/category-select';
import { PeriodPicker } from '@/features/transaction/components/period-picker';
import { SearchField } from '@/features/transaction/components/search-field';
import { TransactionTable } from '@/features/transaction/components/transaction-table';
import { useExportTransactions } from '@/features/transaction/hooks/use-export-transactions';
import { useTransactionDetails } from '@/features/transaction/hooks/use-transaction-details';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { matchesWords, matchingLines, toWords } from '@/features/transaction/transaction.match';
import { NONE, type TransactionSearch } from '@/features/transaction/transaction.search';
import {
  isInAccount,
  isInPeriod,
  isIncomeOrExpense,
  isOfType,
  summarizeTransactions,
  toIsoPeriod,
  type PeriodWithDay,
  type TypeFilter,
} from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { combineQueries } from '@/lib/queries';
import { cn, formatCurrency, formatSignedCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const ALL = 'all';
const PAGE_SIZE = 30;

const typeOptions = [
  { value: 'all', label: m.type_all },
  { value: 'income', label: m.income },
  { value: 'expense', label: m.expenses },
  { value: 'transfer', label: m.transfers },
  { value: 'debt', label: m.debts },
] as const;

const periods: PeriodWithDay[] = ['day', 'month', 'year', 'all'];

const route = getRouteApi('/_authenticated/transactions');

// `all` is left out of the URL, and `null` is said there
const toSearch = (value: string | null) => (value === ALL ? undefined : (value ?? NONE));
const fromSearch = (value = ALL) => (value === NONE ? null : value);

function shownDate({ period, month, day }: TransactionSearch) {
  if (period === 'day' && day) return fromIsoDate(day);
  // today in the current month, or else the first day of the month
  return month && month !== toIsoPeriod('month', new Date())
    ? fromIsoDate(`${month}-01`)
    : new Date();
}

export function TransactionsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { period = 'month', type = ALL, account = ALL, q = '' } = search;
  const date = shownDate(search);
  const category = fromSearch(search.category);
  const activity = fromSearch(search.activity);

  const accountsQuery = useAccount();
  const categoriesQuery = useCategories();
  const activitiesQuery = useActivities();
  const transactionsQuery = useTransactions();
  const details = useTransactionDetails();
  const { isPending, isError, retry } = combineQueries(
    accountsQuery,
    categoriesQuery,
    activitiesQuery,
    transactionsQuery,
  );
  const isMobile = useIsMobile();
  const { handleExport, isExporting } = useExportTransactions();

  // more days are shown for these filters only
  const filterKey = JSON.stringify({ ...search, opened: undefined });
  const [more, setMore] = useState({ filterKey, pages: 1 });
  const pages = more.filterKey === filterKey ? more.pages : 1;

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const activities = activitiesQuery.data ?? [];
  const isInActivity = activityFilter(activities, activity);
  const isInCategory = (line: { categoryId: string | null }) => line.categoryId === category;
  const words = toWords(q);
  const found = details.filter((item) => matchesWords(item, words));
  const withMatchingLines = new Set(
    found
      .filter((item) => matchingLines(item, words).length > 0)
      .map(({ transaction }) => transaction),
  );
  const transactions = found
    .map(({ transaction }) => transaction)
    .filter(
      (transaction) =>
        isInPeriod(transaction.date, period, date) &&
        isOfType(transaction, type) &&
        (account === ALL || isInAccount(transaction, account)) &&
        (category === ALL ||
          (isIncomeOrExpense(transaction) && transaction.lines.some(isInCategory))) &&
        (activity === ALL || (isIncomeOrExpense(transaction) && isInActivity(transaction))),
    )
    .toSorted((a, b) => b.date.localeCompare(a.date));

  const { income, expense, balance } = summarizeTransactions(
    category === ALL
      ? transactions
      : // only what is in this category, as in the reports
        transactions.flatMap(({ type, lines }) =>
          lines.filter(isInCategory).map(({ amount }) => ({ type, amount })),
        ),
  );
  // whole days only
  const lastDate = transactions[pages * PAGE_SIZE - 1]?.date;
  const shown = lastDate
    ? transactions.filter((transaction) => transaction.date >= lastDate)
    : transactions;

  const isFiltered = q !== '' || [type, account, category, activity].some((value) => value !== ALL);
  const filter = (changes: TransactionSearch) =>
    navigate({ search: (previous) => ({ ...previous, ...changes }), replace: true });

  const types = typeOptions.map(({ value, label }) => ({ value, label: label() }));
  const filterType = (value: TypeFilter) => filter({ type: value === ALL ? undefined : value });

  function emptyMessage() {
    if (transactionsQuery.data?.length === 0) return m.transactions_empty();
    return isFiltered ? m.transactions_none() : m.transactions_none_period();
  }

  return (
    <>
      <PageHeader
        title={m.transactions()}
        menu={
          isMobile && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" aria-label={m.more_actions()} />}
              >
                <EllipsisIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-fit">
                <DropdownMenuItem disabled={isExporting} onClick={handleExport}>
                  <DownloadIcon />
                  {m.export()}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        }
      >
        <PeriodPicker
          periods={periods}
          period={period}
          date={date}
          onPeriodChange={(next) => filter({ period: next === 'month' ? undefined : next })}
          onDateChange={(next) =>
            filter({
              month: toIsoPeriod('month', next),
              day: period === 'day' ? toIsoPeriod('day', next) : undefined,
            })
          }
        />
        {!isMobile && (
          <Button variant="outline" disabled={isExporting} onClick={handleExport}>
            <DownloadIcon />
            {m.export()}
          </Button>
        )}
      </PageHeader>

      {isPending ? (
        <PageSkeleton />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : (
        <>
          <Panel>
            <dl className="flex flex-wrap gap-x-14 gap-y-4 max-md:gap-x-6 tabular-nums">
              <Figure label={m.money_in()} className="text-income">
                {formatSignedCurrency(income)}
              </Figure>
              <Figure label={m.money_out()}>{formatSignedCurrency(-expense)}</Figure>
              <Figure label={m.difference()} className={cn(balance < 0 && 'text-destructive')}>
                {balance === 0 ? formatCurrency(0) : formatSignedCurrency(balance)}
              </Figure>
            </dl>
          </Panel>

          <Panel aria-label={m.transactions()} className="gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <SearchField value={q} onValueChange={(next) => filter({ q: next || undefined })} />
              {isMobile ? (
                <ItemSelect
                  aria-label={m.transaction_type()}
                  items={types}
                  value={type}
                  onValueChange={(value) => filterType(value as TypeFilter)}
                />
              ) : (
                <SegmentedControl<TypeFilter>
                  label={m.transaction_type()}
                  options={types}
                  value={type}
                  onValueChange={filterType}
                />
              )}
              {activities.length > 0 && (
                <ActivitySelect
                  withAll
                  aria-label={m.activity()}
                  activities={activities}
                  value={activity}
                  onValueChange={(value) => filter({ activity: toSearch(value) })}
                />
              )}
              {accounts.length > 1 && (
                <ItemSelect
                  aria-label={m.account()}
                  items={[
                    { value: ALL, label: m.accounts_all() },
                    ...accounts.map(({ id, name }) => ({ value: id, label: name })),
                  ]}
                  value={account}
                  onValueChange={(value) => filter({ account: toSearch(value) })}
                />
              )}
              {categories.length > 0 && (
                <CategorySelect
                  withAll
                  aria-label={m.category()}
                  categories={categories}
                  value={category}
                  onValueChange={(value) => filter({ category: toSearch(value) })}
                />
              )}
              {isFiltered && (
                <Button
                  variant="text"
                  className="px-2"
                  onClick={() =>
                    filter({
                      q: undefined,
                      type: undefined,
                      account: undefined,
                      category: undefined,
                      activity: undefined,
                    })
                  }
                >
                  {m.filters_clear()}
                </Button>
              )}
            </div>

            {shown.length > 0 ? (
              <TransactionTable
                withActions
                transactions={shown}
                accounts={accounts}
                categories={categories}
                activities={activities}
                isOpenedByDefault={(transaction) =>
                  category !== ALL || withMatchingLines.has(transaction)
                }
              />
            ) : (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                <p className="text-muted-foreground">{emptyMessage()}</p>
                {words.length > 0 && period !== 'all' && (
                  <Button variant="outline" onClick={() => filter({ period: 'all' })}>
                    {m.search_all_time()}
                  </Button>
                )}
              </div>
            )}
            {shown.length < transactions.length && (
              <Button
                variant="outline"
                className="self-center"
                onClick={() => setMore({ filterKey, pages: pages + 1 })}
              >
                {m.show_earlier_days()}
              </Button>
            )}
          </Panel>
        </>
      )}
    </>
  );
}

function Figure({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: string;
}) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          'font-heading text-2xl leading-tight font-semibold whitespace-nowrap max-md:text-xl',
          className,
        )}
      >
        {children}
      </dd>
    </div>
  );
}
