import { useAppActions } from '@/components/layout/app-actions';
import { AlertText } from '@/components/alert-text';
import { Button } from '@/components/ui/button';
import {
  formatDueAmount,
  repeatLabels,
  type Due,
} from '@/features/scheduled-payment/scheduled-payment.utils';
import { capitalize, formatDate, formatDay } from '@/lib/dates';
import { toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ReactNode } from 'react';

export function DueRow({
  due,
  lateText = m.late_since({ date: formatDate(due.date) }),
  withRepeat = false,
  children,
}: {
  due: Due;
  lateText?: string;
  withRepeat?: boolean;
  children?: ReactNode;
}) {
  const { pay, repay } = useAppActions();
  const { payment, debt, name, isNext } = due;
  const labels = { name, date: formatDate(due.date) };
  const details = [
    capitalize(formatDay(due.date)),
    debt && m.debt().toLowerCase(),
    withRepeat &&
      payment &&
      payment.repeat !== 'once' &&
      repeatLabels[payment.repeat]().toLowerCase(),
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 max-[374px]:gap-x-2 border-b py-[11px] last:border-0">
      <div className="min-w-0 flex-1 max-md:basis-full">
        <p className="font-medium wrap-anywhere">{name}</p>
        {due.date < toIsoDate(new Date()) ? (
          <AlertText>{lateText}</AlertText>
        ) : (
          <p className="text-sm text-muted-foreground">{details.join(', ')}</p>
        )}
      </div>
      <span className="text-right tabular-nums max-md:mr-auto max-md:font-medium">
        {formatDueAmount(due)}
      </span>
      <Button
        variant="outline"
        size="row"
        aria-label={debt ? m.debt_repay_named(labels) : m.payment_pay_named(labels)}
        // the earlier ones come first
        disabled={!isNext}
        onClick={() => (payment ? pay(payment) : repay(debt))}
      >
        {debt ? m.repay() : m.payment_pay()}
      </Button>
      {children}
    </li>
  );
}
