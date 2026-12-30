import { PencilIcon, Trash2Icon } from 'lucide-react';

import { useAppActions } from '@/components/layout/app-actions';
import { Button } from '@/components/ui/button';
import { isEditable, transactionTitle } from '@/features/transaction/transaction.utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

export function TransactionActions({
  transaction,
  accounts,
}: {
  transaction: Transaction;
  accounts: Account[];
}) {
  const { editTransaction, deleteTransaction } = useAppActions();
  if (!isEditable(transaction, accounts)) return null;

  const name = transactionTitle(transaction);
  return (
    <span className="flex max-[374px]:flex-col">
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground"
        aria-label={m.transaction_edit_named({ name })}
        onClick={() => editTransaction(transaction)}
      >
        <PencilIcon />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-destructive"
        aria-label={m.transaction_delete_named({ name })}
        onClick={() => deleteTransaction(transaction)}
      >
        <Trash2Icon />
      </Button>
    </span>
  );
}
