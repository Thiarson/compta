import { EllipsisIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DueAmount } from '@/features/scheduled-payment/components/due-amount';
import { repeatLabels, shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';
import type { Due } from '@/features/scheduled-payment/scheduled-payment.utils';

export type DueActions = {
  onPay: (payment: ScheduledPayment) => void;
  onEdit: (payment: ScheduledPayment) => void;
  onDelete: (payment: ScheduledPayment) => void;
};

export function DueList({
  title,
  dues,
  isLate = false,
  onPay,
  onEdit,
  onDelete,
}: {
  title: string;
  dues: Due[];
  isLate?: boolean;
} & DueActions) {
  if (dues.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2
        className={cn('text-sm font-medium', isLate ? 'text-destructive' : 'text-muted-foreground')}
      >
        {title}
      </h2>
      <Card className="py-0">
        <ul aria-label={title} className="divide-y">
          {dues.map(({ payment, date, isNext }) => {
            const labels = { name: payment.name, date: shortDate(date) };

            return (
              <li key={`${payment.id}-${date}`} className="flex items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{payment.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {labels.date} · {repeatLabels[payment.repeat]()}
                  </p>
                </div>
                <span className="font-medium">
                  <DueAmount {...payment} />
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={m.payment_pay_named(labels)}
                  // the earlier ones come first
                  disabled={!isNext}
                  onClick={() => onPay(payment)}
                >
                  {m.payment_pay()}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button variant="ghost" size="icon-sm" aria-label={m.payment_more(labels)} />
                    }
                  >
                    <EllipsisIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-fit">
                    <DropdownMenuItem onClick={() => onEdit(payment)}>{m.edit()}</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => onDelete(payment)}>
                      {m.delete()}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}
