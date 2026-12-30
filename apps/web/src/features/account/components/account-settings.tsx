import { useState } from 'react';
import { Trash2Icon } from 'lucide-react';

import { EditableRow } from '@/components/editable-row';
import { LoadError } from '@/components/errors/load-error';
import { PageSkeleton } from '@/components/page-skeleton';
import { SettingsIntro } from '@/components/settings-intro';
import { Panel } from '@/components/ui/panel';
import { useAccount, type Account } from '@/features/account/account.hooks';
import { AccountDialog } from '@/features/account/components/account-dialog';
import { DeleteAccountDialog } from '@/features/account/components/delete-account-dialog';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { combineQueries } from '@/lib/queries';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function AccountSettings() {
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();
  const { isPending, isError, retry } = combineQueries(accountsQuery, transactionsQuery);
  const formDialog = useFormDialog<Account>();
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  if (isPending) return <PageSkeleton />;
  if (isError) return <LoadError onRetry={retry} />;

  const accounts = accountsQuery.data ?? [];

  return (
    <>
      <SettingsIntro
        text={m.accounts_description()}
        actionLabel={m.account_add()}
        onAction={() => formDialog.show()}
      />
      {accounts.length > 0 && (
        <Panel className="max-w-2xl">
          <ul aria-label={m.accounts()}>
            {accounts.map((account) => {
              const balance = balanceOf([account], transactionsQuery.data ?? []);
              return (
                <EditableRow
                  key={account.id}
                  name={account.name}
                  editLabel={m.account_edit_named({ name: account.name })}
                  onEdit={() => formDialog.show(account)}
                  removal={
                    accounts.length > 1
                      ? {
                          label: m.account_delete_named({ name: account.name }),
                          icon: Trash2Icon,
                          onClick: () => setDeleteTarget(account),
                        }
                      : undefined
                  }
                >
                  <span
                    className={cn(
                      'px-3 whitespace-nowrap tabular-nums',
                      balance < 0 && 'text-destructive',
                    )}
                  >
                    {formatCurrency(balance)}
                  </span>
                </EditableRow>
              );
            })}
          </ul>
        </Panel>
      )}

      <AccountDialog
        key={`form-${formDialog.key}`}
        account={formDialog.item}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      <DeleteAccountDialog
        key={`delete-${deleteTarget?.id}`}
        account={deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      />
    </>
  );
}
