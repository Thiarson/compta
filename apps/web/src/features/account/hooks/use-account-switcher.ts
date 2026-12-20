import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

import { createAccountDeletedHandler, type Account } from '@/features/account/account.hooks';
import { useActiveAccount } from '@/features/account/hooks/use-active-account';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';

import type { MouseEvent } from 'react';

export function useAccountSwitcher() {
  const { accounts, activeAccount } = useActiveAccount();
  const { data: transactions } = useTransactions();
  const navigate = useNavigate();
  const [addAccountOpen, setAddAccountOpen] = useState(false);
  // a new key per opening gives the dialog a blank form
  const [addAccountKey, setAddAccountKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  // Unknown until the transactions load: better no amount than a wrong zero.
  const balances =
    accounts && transactions
      ? {
          total: balanceOf(accounts, transactions),
          byAccountId: new Map(
            accounts.map((account) => [account.id, balanceOf([account], transactions)]),
          ),
        }
      : undefined;

  function selectAccount(id: string) {
    navigate({ to: '/accounts/$accountId', params: { accountId: id } });
  }

  function openAddAccount() {
    setAddAccountKey((key) => key + 1);
    setAddAccountOpen(true);
  }

  function requestDelete(event: MouseEvent, account: Account) {
    // the button sits inside a menu item that would otherwise select the account
    event.stopPropagation();
    setDeleteTarget(account);
  }

  function handleDeleteOpenChange(open: boolean) {
    if (!open) setDeleteTarget(null);
  }

  return {
    accounts,
    activeAccount,
    balances,
    addAccountKey,
    addAccountOpen,
    setAddAccountOpen,
    openAddAccount,
    deleteTarget,
    requestDelete,
    handleDeleteOpenChange,
    handleAccountDeleted: createAccountDeletedHandler(accounts, activeAccount?.id, selectAccount),
    selectAccount,
  };
}
