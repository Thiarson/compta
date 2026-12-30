import { useState } from 'react';
import { transactionTypes } from '@compta/contracts';

import { parseAmount } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type {
  EditableTransaction,
  TransactionFormType,
} from '@/features/transaction/transaction.hooks';

const defaultDescriptions = { income: m.income, expense: m.expense, transfer: m.transfer };

function typesFor(accounts: Account[], transaction?: EditableTransaction | null) {
  const canTransfer = accounts.length > 1;
  const types: TransactionFormType[] = [...transactionTypes];

  if (transaction) return transaction.type === 'transfer' ? [transaction.type] : types;
  return canTransfer ? [...types, 'transfer' as const] : types;
}

const otherAccountId = (accounts: Account[], accountId: string) =>
  accounts.find(({ id }) => id !== accountId)?.id ?? null;

export function useTransactionFields({
  accounts,
  defaultAccountId,
  defaultDate,
  categories,
  activities,
  transaction,
  defaultType = 'expense',
}: {
  accounts: Account[];
  defaultAccountId: string;
  defaultDate: string;
  categories: Category[];
  activities: Activity[];
  transaction?: EditableTransaction | null;
  defaultType?: TransactionFormType;
}) {
  const [type, setType] = useState<TransactionFormType>(transaction?.type ?? defaultType);
  const [accountId, setAccountId] = useState(transaction?.accountId ?? defaultAccountId);
  const [toAccountId, setToAccountId] = useState(
    transaction?.toAccountId ?? otherAccountId(accounts, defaultAccountId),
  );
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? null);
  const [activityId, setActivityId] = useState(transaction?.activityId ?? null);
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [date, setDate] = useState(transaction?.date ?? defaultDate);
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);
  const trimmedDescription = description.trim();
  const isDescriptionValid = trimmedDescription.length !== 1;
  const hasErrors = touched && (parsedAmount === null || !isDescriptionValid);

  // An archived category or activity is only offered to the transaction that already has it.
  const availableCategories = categories.filter(
    (category) =>
      category.type === type && (!category.isArchived || category.id === transaction?.categoryId),
  );
  const availableActivities = activities.filter(
    (activity) => !activity.isArchived || activity.id === transaction?.activityId,
  );

  function changeType(next: TransactionFormType) {
    setType(next);
    if (next !== type) setCategoryId(null);
  }

  // Choosing the account already on the other side swaps the two.
  function changeAccount(next: string) {
    if (next === toAccountId) setToAccountId(accountId);
    setAccountId(next);
  }

  function changeToAccount(next: string) {
    if (next === accountId && toAccountId) setAccountId(toAccountId);
    setToAccountId(next);
  }

  // for the next transaction, which often shares the rest
  function clear() {
    setAmount('');
    setDescription('');
    setTouched(false);
  }

  function validate() {
    setTouched(true);
    const category = categories.find(({ id }) => id === categoryId);
    if (parsedAmount === null || !isDescriptionValid || date === '') return null;

    const values = {
      amount: parsedAmount,
      date,
      description: trimmedDescription || category?.name || defaultDescriptions[type](),
    };
    if (type !== 'transfer') return { type, accountId, categoryId, activityId, ...values };
    return toAccountId && { type, accountId, toAccountId, ...values };
  }

  return {
    fields: {
      types: typesFor(accounts, transaction),
      type,
      setType: changeType,
      accounts,
      accountId,
      setAccountId: changeAccount,
      toAccountId,
      setToAccountId: changeToAccount,
      categories: availableCategories,
      categoryId,
      setCategoryId,
      activities: availableActivities,
      activityId,
      setActivityId,
      amount,
      setAmount,
      date,
      setDate,
      description,
      setDescription,
      showAmountError: touched && parsedAmount === null,
      showDateError: touched && date === '',
      showDescriptionError: touched && !isDescriptionValid,
    },
    hasErrors,
    validate,
    clear,
  };
}
