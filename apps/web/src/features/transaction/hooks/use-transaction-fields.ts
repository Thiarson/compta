import { useState } from 'react';
import { parseAmount } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type {
  EditableTransaction,
  TransactionType,
} from '@/features/transaction/transaction.hooks';

export function useTransactionFields({
  categories,
  activities,
  transaction,
}: {
  categories: Category[];
  activities: Activity[];
  transaction?: EditableTransaction | null;
}) {
  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense');
  const [categoryId, setCategoryId] = useState(transaction?.categoryId ?? null);
  const [activityId, setActivityId] = useState(transaction?.activityId ?? null);
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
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
    if (parsedAmount === null || !isDescriptionValid) return null;

    return {
      type,
      categoryId,
      activityId,
      amount: parsedAmount,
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
      showAmountError: touched && parsedAmount === null,
      showDescriptionError: touched && !isDescriptionValid,
    },
    hasErrors,
    validate,
    reset,
  };
}
