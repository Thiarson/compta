import type { NewAccount } from '@compta/db';

export const BUILT_IN_ACCOUNTS = [
  { key: 'opening_balance', type: 'equity', purpose: 'opening' },
  { key: 'uncategorized_income', type: 'income', purpose: 'category' },
  { key: 'uncategorized_expense', type: 'expense', purpose: 'category' },
] as const satisfies Omit<NewAccount, 'userId'>[];

export type BuiltInAccountKey = (typeof BUILT_IN_ACCOUNTS)[number]['key'];
