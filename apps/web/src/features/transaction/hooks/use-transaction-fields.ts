import { useState } from 'react';
import { MAX_LINES, transactionTypes } from '@compta/contracts';

import { parseAmount } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type {
  EditableTransaction,
  TransactionFormType,
} from '@/features/transaction/transaction.hooks';

export interface ExtraLine {
  key: number;
  categoryId: string | null;
  amount: string;
  description: string;
}

const isTextValid = (text: string) => text.trim().length !== 1;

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
  const [mainLine, extraLines] =
    transaction?.type === 'transfer'
      ? [undefined, transaction.lines]
      : [transaction?.lines[0], transaction?.lines.slice(1) ?? []];
  const [type, setType] = useState<TransactionFormType>(transaction?.type ?? defaultType);
  const [accountId, setAccountId] = useState(transaction?.accountId ?? defaultAccountId);
  const [toAccountId, setToAccountId] = useState(
    transaction?.toAccountId ?? otherAccountId(accounts, defaultAccountId),
  );
  const [categoryId, setCategoryId] = useState(mainLine?.categoryId ?? null);
  const [activityId, setActivityId] = useState(transaction?.activityId ?? null);
  const [amount, setAmount] = useState(
    transaction ? String(mainLine?.amount ?? transaction.amount) : '',
  );
  const [extras, setExtras] = useState<ExtraLine[]>(() =>
    extraLines.map((line, key) => ({
      key,
      categoryId: line.categoryId,
      amount: String(line.amount),
      description: line.description ?? '',
    })),
  );
  const [date, setDate] = useState(transaction?.date ?? defaultDate);
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);
  const trimmedDescription = description.trim();
  const isDescriptionValid = isTextValid(description);
  const areExtrasValid = extras.every(
    (line) => parseAmount(line.amount) !== null && isTextValid(line.description),
  );
  const isValid = parsedAmount !== null && isDescriptionValid && areExtrasValid;
  const hasErrors = touched && !isValid;
  const total =
    parsedAmount === null
      ? null
      : extras.reduce((sum, line) => sum + (parseAmount(line.amount) ?? 0), parsedAmount);

  // An archived category or activity is only offered to the transaction that already has it.
  const availableCategories = categories.filter(
    (category) =>
      category.type === (type === 'income' ? 'income' : 'expense') &&
      (!category.isArchived ||
        transaction?.lines.some(({ categoryId }) => categoryId === category.id)),
  );
  const availableActivities = activities.filter(
    (activity) => !activity.isArchived || activity.id === transaction?.activityId,
  );

  function changeType(next: TransactionFormType) {
    setType(next);
    if (next === type) return;
    setCategoryId(null);
    setExtras((current) => current.map((line) => ({ ...line, categoryId: null })));
  }

  function changeCategory(next: string | null) {
    setExtras((current) =>
      current.map((line) =>
        line.categoryId === categoryId ? { ...line, categoryId: next } : line,
      ),
    );
    setCategoryId(next);
  }

  function addExtra() {
    setExtras((current) => [
      ...current,
      { key: (current.at(-1)?.key ?? 0) + 1, categoryId, amount: '', description: '' },
    ]);
  }

  function changeExtra(key: number, changes: Partial<Omit<ExtraLine, 'key'>>) {
    setExtras((current) =>
      current.map((line) => (line.key === key ? { ...line, ...changes } : line)),
    );
  }

  function removeExtra(key: number) {
    setExtras((current) => current.filter((line) => line.key !== key));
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
    setExtras([]);
    setDescription('');
    setTouched(false);
  }

  function validate() {
    setTouched(true);
    const category = categories.find(({ id }) => id === categoryId);
    if (parsedAmount === null || !isValid || date === '') return null;

    const values = {
      date,
      description: trimmedDescription || category?.name || defaultDescriptions[type](),
    };
    const lines = extras.map((line) => ({
      categoryId: line.categoryId,
      amount: parseAmount(line.amount)!,
      description: line.description.trim() || null,
    }));
    if (type === 'transfer') {
      return (
        toAccountId && { type, accountId, toAccountId, amount: parsedAmount, lines, ...values }
      );
    }
    lines.unshift({ categoryId, amount: parsedAmount, description: null });
    return { type, accountId, activityId, lines, ...values };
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
      setCategoryId: changeCategory,
      activities: availableActivities,
      activityId,
      setActivityId,
      amount,
      setAmount,
      extras,
      canAddExtra: extras.length < MAX_LINES - 1,
      addExtra,
      changeExtra,
      removeExtra,
      total,
      date,
      setDate,
      description,
      setDescription,
      showAmountError: touched && parsedAmount === null,
      extraErrors: (line: ExtraLine) => ({
        showAmountError: touched && parseAmount(line.amount) === null,
        showDescriptionError: touched && !isTextValid(line.description),
      }),
      showDateError: touched && date === '',
      showDescriptionError: touched && !isDescriptionValid,
    },
    hasErrors,
    validate,
    clear,
  };
}
