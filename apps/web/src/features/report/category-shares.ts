import type { Transaction } from '@/features/transaction/transaction.hooks';

const MAX_CATEGORIES = 8;

export function categoryShares(transactions: Transaction[]) {
  const totals = new Map<string | null, number>();
  const lines = transactions.filter(({ type }) => type === 'expense').flatMap(({ lines }) => lines);
  for (const { categoryId, amount } of lines) {
    totals.set(categoryId, (totals.get(categoryId) ?? 0) + amount);
  }
  const all = [...totals.values()].reduce((sum, amount) => sum + amount, 0);
  const sorted = [...totals]
    .map(([categoryId, amount]) => ({ categoryId, amount, share: amount / all }))
    .toSorted((a, b) => b.amount - a.amount);

  // a single category is better named than called « everything else »
  const shown = sorted.length > MAX_CATEGORIES + 1 ? sorted.slice(0, MAX_CATEGORIES) : sorted;
  const rest = sorted.slice(shown.length).reduce((sum, { amount }) => sum + amount, 0);
  return { categories: shown, rest: rest > 0 ? { amount: rest, share: rest / all } : null };
}
