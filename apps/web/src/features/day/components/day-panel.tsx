import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from 'lucide-react';
import { differenceInCalendarDays } from 'date-fns';

import { useAppActions } from '@/components/layout/app-actions';
import { Button } from '@/components/ui/button';
import { DayDrawer } from '@/features/day/components/day-drawer';
import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { ALL_ACTIVITIES, activityFilter } from '@/features/activity/activity.utils';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { useCategories } from '@/features/category/category.hooks';
import { useDebts } from '@/features/debt/debt.hooks';
import { DueRow } from '@/features/scheduled-payment/components/due-row';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { dueKey, groupDues } from '@/features/scheduled-payment/scheduled-payment.utils';
import { LinesToggle } from '@/features/transaction/components/lines-toggle';
import { SignedAmount } from '@/features/transaction/components/signed-amount';
import { TransactionActions } from '@/features/transaction/components/transaction-actions';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import {
  accountLabel,
  isIncomeOrExpense,
  shiftDate,
  shortCategoryLabel,
  splitLines,
  summarizeTransactions,
  transactionTitle,
} from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { capitalize, formatDay } from '@/lib/dates';
import { formatCurrency, fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

export function DayPanel({
  date,
  isCovered,
  onClose,
}: {
  date: string | null;
  isCovered: boolean;
  onClose: () => void;
}) {
  const { openDay } = useAppActions();
  const isMobile = useIsMobile();
  // still shown while the panel closes
  const [shownDate, setShownDate] = useState(date);
  if (date && date !== shownDate) setShownDate(date);
  // kept from day to day, until the panel closes
  const [activity, setActivity] = useState<string | null>(ALL_ACTIVITIES);
  if (!date && activity !== ALL_ACTIVITIES) setActivity(ALL_ACTIVITIES);

  const step = (by: 1 | -1) => date && openDay(toIsoDate(shiftDate(fromIsoDate(date), 'day', by)));

  return (
    <DayDrawer
      open={date !== null && !isCovered}
      title={shownDate ? capitalize(formatDay(shownDate)) : ''}
      // a phone has no calendar beside the day
      navigation={
        isMobile && (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={m.period_previous({ period: 'day' })}
              onClick={() => step(-1)}
            >
              <ChevronLeftIcon className="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={m.period_next({ period: 'day' })}
              onClick={() => step(1)}
            >
              <ChevronRightIcon className="size-5" />
            </Button>
          </>
        )
      }
      onClose={onClose}
    >
      {shownDate && (
        <DayContent date={shownDate} activity={activity} onActivityChange={setActivity} />
      )}
    </DayDrawer>
  );
}

function DayContent({
  date,
  activity,
  onActivityChange,
}: {
  date: string;
  activity: string | null;
  onActivityChange: (activity: string | null) => void;
}) {
  const { addTransaction } = useAppActions();
  const { data: accounts = [] } = useAccount();
  const { data: categories = [] } = useCategories();
  const { data: activities = [] } = useActivities();
  const { data: transactions = [] } = useTransactions();
  const { data: payments = [] } = useScheduledPayments();
  const { data: debts = [] } = useDebts();

  const dues = groupDues(payments, debts, new Date()).all.filter((due) => due.date === date);
  const ofDay = transactions.filter((transaction) => transaction.date === date);
  const isInActivity = activityFilter(activities, activity);
  const recorded =
    activity === ALL_ACTIVITIES
      ? ofDay
      : ofDay.filter((transaction) => isIncomeOrExpense(transaction) && isInActivity(transaction));
  const { income, expense } = summarizeTransactions(recorded);
  const totals = [
    income > 0 && m.day_received({ amount: formatCurrency(income) }),
    expense > 0 && m.day_spent({ amount: formatCurrency(expense) }),
  ].filter(Boolean);

  return (
    <>
      {dues.length > 0 && (
        <section aria-label={m.to_pay()}>
          <h2 className="font-sans text-lg">{m.to_pay()}</h2>
          <ul>
            {dues.map((due) => (
              <DueRow
                key={dueKey(due)}
                due={due}
                lateText={m.late_by_days({
                  count: differenceInCalendarDays(new Date(), fromIsoDate(date)),
                })}
              />
            ))}
          </ul>
        </section>
      )}
      <section aria-label={m.calendar_recorded()}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-sans text-lg">{m.calendar_recorded()}</h2>
          <span className="text-right text-muted-foreground tabular-nums">{totals.join(', ')}</span>
        </div>
        {activities.length > 0 && (
          <div className="pt-2">
            <ActivitySelect
              withAll
              aria-label={m.activity()}
              activities={activities}
              value={activity}
              onValueChange={onActivityChange}
            />
          </div>
        )}
        {recorded.length > 0 ? (
          <ul>
            {recorded.map((transaction) => (
              <DayTransaction
                key={`${transaction.id}-${transaction.type}`}
                transaction={transaction}
                accounts={accounts}
                categories={categories}
                activity={activities.find(({ id }) => id === transaction.activityId)?.name}
              />
            ))}
          </ul>
        ) : (
          <p className="pt-2 text-muted-foreground">
            {ofDay.length > 0 ? m.transactions_none() : m.day_empty()}
          </p>
        )}
      </section>
      <Button disabled={accounts.length === 0} onClick={() => addTransaction(date)}>
        <PlusIcon />
        {m.day_add()}
      </Button>
    </>
  );
}

function DayTransaction({
  transaction,
  accounts,
  categories,
  activity,
}: {
  transaction: Transaction;
  accounts: Account[];
  categories: Category[];
  activity?: string;
}) {
  const [open, setOpen] = useState(false);
  const lines = splitLines(transaction, categories);

  return (
    <li className="border-b py-[11px] last:border-0">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium wrap-anywhere">{transactionTitle(transaction)}</p>
          <p className="text-sm text-muted-foreground">
            {[
              activity,
              shortCategoryLabel(transaction, categories),
              accountLabel(transaction, accounts),
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
          {lines.length > 0 && (
            <LinesToggle transaction={transaction} open={open} onOpenChange={setOpen} />
          )}
        </div>
        <SignedAmount transaction={transaction} />
        <TransactionActions transaction={transaction} accounts={accounts} />
      </div>
      {open && lines.length > 0 && (
        <ul className="mt-1 rounded-md bg-muted px-3 text-sm">
          {lines.map(({ name, category, amount }, index) => (
            <li key={index} className="flex items-baseline gap-3 border-b py-2 last:border-0">
              <div className="min-w-0 flex-1 wrap-anywhere">
                {name}
                <span className="block text-muted-foreground">{category}</span>
              </div>
              <span className="whitespace-nowrap tabular-nums">{formatCurrency(amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
