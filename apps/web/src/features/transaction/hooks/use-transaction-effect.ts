import { useActivityReport, type Activity } from '@/features/activity/activity.hooks';
import { sumAmounts } from '@/features/budget/budget.utils';
import { useMonthBudget } from '@/features/budget/hooks/use-month-budget';
import { useMoneyPlan } from '@/features/home/hooks/use-money-plan';
import { formatDueAmount } from '@/features/scheduled-payment/scheduled-payment.utils';
import { summarizeTransactions, toIsoPeriod } from '@/features/transaction/transaction.utils';
import { capitalize } from '@/lib/dates';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';
import type { TransactionFormType } from '@/features/transaction/transaction.hooks';

export function useTransactionEffect({
  type,
  amount,
  lines,
  activityId,
  date,
  categories,
  activities,
}: {
  type: TransactionFormType;
  amount: number | null;
  lines: { categoryId: string | null; amount: number }[];
  activityId: string | null;
  date: string;
  categories: Category[];
  activities: Activity[];
}) {
  const month = toIsoPeriod('month', new Date());
  const plan = useMoneyPlan();
  const budget = useMonthBudget(month);
  const report = useActivityReport(month).data;

  if (type === 'transfer' && !amount) return m.effect_transfer();
  if (amount === null) return null;

  const isThisMonth = date.startsWith(month);
  const signed = type === 'income' ? amount : -amount;

  const activity = type !== 'transfer' && activities.find(({ id }) => id === activityId);
  if (activity) {
    if (!report || !isThisMonth) return null;
    const lines = report.filter((line) => line.activityId === activity.id);
    const result = summarizeTransactions(lines).balance + signed;
    return m.effect_activity({ name: activity.fullName, amount: formatCurrency(result) });
  }

  if (activities.some(({ isArchived }) => !isArchived)) return m.effect_shared();

  if (plan.isPending || plan.isError || budget.isPending || budget.isError) return null;

  const free = plan.free.amount + signed;
  const text = formatDueAmount({ ...plan.free, amount: Math.abs(free) });
  const sentences = [
    free < 0 ? m.effect_short({ amount: text }) : capitalize(m.effect_free({ amount: text })),
  ];

  for (const { categoryId, limit, spent } of budget.spending.planned) {
    const own = lines.filter((line) => line.categoryId === categoryId);
    if (type === 'income' || !isThisMonth || own.length === 0) continue;

    const left = limit - spent - sumAmounts(own);
    const inputs = {
      name: categories.find(({ id }) => id === categoryId)?.name ?? '',
      amount: formatCurrency(Math.abs(left)),
    };
    sentences.push(left < 0 ? m.effect_budget_over(inputs) : m.effect_budget_left(inputs));
  }
  return sentences.join(' ');
}
