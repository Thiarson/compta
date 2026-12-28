import { useState } from 'react';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Transaction, TransactionType } from '@/features/transaction/transaction.hooks';

export function useTransactionFields({
  categories,
  activities,
  transaction,
}: {
  categories: Category[];
  activities: Activity[];
  transaction?: Transaction | null;
}) {
  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? null);
  const [activityId, setActivityId] = useState(transaction?.activityId ?? null);
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [touched, setTouched] = useState(false);

  const parsedAmount = Number(amount);
  const isAmountValid = amount.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const trimmedDescription = description.trim();
  const isDescriptionValid = trimmedDescription.length !== 1;
  const isValid = isAmountValid && isDescriptionValid;

  // An archived category or activity is only offered to the transaction that already has it.
  const availableCategories = categories.filter(
    (category) =>
      category.type === type && (!category.isArchived || category.id === transaction?.categoryId),
  );
  const availableActivities = activities.filter(
    (activity) => !activity.isArchived || activity.id === transaction?.activityId,
  );

  function changeType(next: TransactionType) {
    setType(next);
    if (next !== type) setCategoryId(null);
  }

  function reset() {
    setType('expense');
    setCategoryId(null);
    setActivityId(null);
    setAmount('');
    setDescription('');
    setTouched(false);
  }

  function validate() {
    setTouched(true);
    if (!isValid) return null;

    return {
      type,
      categoryId,
      activityId,
      amount: Math.round(parsedAmount),
      description: trimmedDescription || (type === 'income' ? m.income() : m.expense()),
    };
  }

  return {
    fields: {
      type,
      setType: changeType,
      categories: availableCategories,
      categoryId,
      setCategoryId,
      activities: availableActivities,
      activityId,
      setActivityId,
      amount,
      setAmount,
      description,
      setDescription,
      showAmountError: touched && !isAmountValid,
      showDescriptionError: touched && !isDescriptionValid,
    },
    hasErrors: touched && !isValid,
    validate,
    reset,
  };
}
