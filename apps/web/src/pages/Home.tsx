import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/errors/load-error';
import { PageSkeleton } from '@/components/page-skeleton';
import { useAccount } from '@/features/account/account.hooks';
import { AccountDialog } from '@/features/account/components/account-dialog';
import { useActivities } from '@/features/activity/activity.hooks';
import { HomeOverview } from '@/features/home/components/home-overview';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { combineQueries } from '@/lib/queries';
import { m } from '@/paraglide/messages';

export function HomePage() {
  const accountsQuery = useAccount();
  const { isPending, isError, retry } = combineQueries(accountsQuery, useActivities());
  const accountDialog = useFormDialog();

  if (isPending) return <PageSkeleton />;
  if (isError) return <LoadError onRetry={retry} />;

  return (
    <>
      {accountsQuery.data?.length === 0 ? (
        <>
          <h1 className="sr-only">{m.home()}</h1>
          <EmptyState
            title={m.no_accounts_title()}
            description={m.no_accounts_description()}
            actionLabel={m.account_add()}
            onAction={() => accountDialog.show()}
          />
        </>
      ) : (
        <HomeOverview />
      )}
      <AccountDialog
        key={accountDialog.key}
        open={accountDialog.open}
        onOpenChange={accountDialog.setOpen}
      />
    </>
  );
}
