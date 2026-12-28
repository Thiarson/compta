import { m } from '@/paraglide/messages';

import type { DebtKind } from '@compta/contracts';
import type { Debt } from '@/features/debt/debt.hooks';

export const kindLabels: Record<DebtKind, () => string> = {
  lent: m.debt_kind_lent,
  borrowed: m.debt_kind_borrowed,
  paid_for_me: m.debt_kind_paid_for_me,
};

export const isOwedToMe = ({ kind }: Pick<Debt, 'kind'>) => kind === 'lent';

export const repaidOf = ({ repayments }: Debt) =>
  repayments.reduce((total, { amount }) => total + amount, 0);

export const remainingOf = (debt: Debt) => debt.amount - repaidOf(debt);

export function totalsOf(debts: Debt[]) {
  const sum = (list: Debt[]) => list.reduce((total, debt) => total + remainingOf(debt), 0);

  return {
    owedToMe: sum(debts.filter(isOwedToMe)),
    iOwe: sum(debts.filter((debt) => !isOwedToMe(debt))),
  };
}
