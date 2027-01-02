import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { useIsBusiness } from '@/features/activity/activity.hooks';
import { sumAmounts } from '@/features/budget/budget.utils';
import { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import { useCreateTransaction } from '@/features/transaction/transaction.hooks';
import { formatCurrency, formatSignedCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { TransactionInput } from '@/features/transaction/transaction.hooks';
import type { SubmitEvent } from 'react';

const MAX_ADDED = 4;

const addedLabels = {
  income: m.income_added,
  expense: m.expense_added,
  transfer: m.transfer_added,
};

export function useAddTransactionForm({
  onOpenChange,
  accounts,
  defaultDate = toIsoDate(new Date()),
  categories,
  activities,
}: {
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  defaultDate?: string;
  categories: Category[];
  activities: Activity[];
}) {
  const { mutate, error, isPending } = useCreateTransaction();
  const { fields, hasErrors, validate, clear } = useTransactionFields({
    accounts,
    defaultAccountId: accounts[0].id,
    defaultDate,
    categories,
    activities,
    defaultType: useIsBusiness() ? 'income' : 'expense',
  });
  const [added, setAdded] = useState<{ id: string; text: string; amount: string }[]>([]);
  const amountRef = useRef<HTMLInputElement>(null);

  function describe(input: TransactionInput) {
    if (input.type === 'transfer') {
      return { text: m.transfer(), amount: formatCurrency(input.amount) };
    }
    const total = sumAmounts(input.lines);
    const names = [
      activities.find(({ id }) => id === input.activityId)?.fullName,
      categories.find(({ id }) => id === input.lines[0].categoryId)?.name ?? input.description,
    ];
    return {
      text: names.filter(Boolean).join(', '),
      amount: formatSignedCurrency(input.type === 'income' ? total : -total),
    };
  }

  function add(onAdded: (input: TransactionInput, id: string) => void) {
    const input = validate();
    if (!input) {
      amountRef.current?.focus();
      return;
    }
    mutate(input, { onSuccess: ({ id }) => onAdded(input, id) });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    add(({ type }) => {
      onOpenChange(false);
      toast.success(addedLabels[type]());
    });
  }

  function addAnother() {
    add((input, id) => {
      setAdded((current) => [{ id, ...describe(input) }, ...current].slice(0, MAX_ADDED));
      clear();
      amountRef.current?.focus();
    });
  }

  return {
    fields,
    amountRef,
    added,
    isSubmitDisabled: isPending || hasErrors,
    error,
    handleSubmit,
    addAnother,
  };
}
