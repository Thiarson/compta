import { Link } from '@tanstack/react-router';

import { Section } from '@/components/section';
import { sectionLinkClassName } from '@/components/section-link';
import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { TransactionTable } from '@/features/transaction/components/transaction-table';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { m } from '@/paraglide/messages';

const SHOWN = 5;

export function LatestTransactions() {
  const { data: transactions = [] } = useTransactions();
  const { data: accounts = [] } = useAccount();
  const { data: categories = [] } = useCategories();
  const { data: activities = [] } = useActivities();
  const latest = transactions.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, SHOWN);

  return (
    <Section
      title={m.latest_transactions()}
      action={
        <Link to="/transactions" className={sectionLinkClassName}>
          {m.see_all_transactions()}
        </Link>
      }
    >
      {latest.length > 0 ? (
        <TransactionTable
          transactions={latest}
          accounts={accounts}
          categories={categories}
          activities={activities}
        />
      ) : (
        <p className="text-muted-foreground">{m.transactions_empty()}</p>
      )}
    </Section>
  );
}
