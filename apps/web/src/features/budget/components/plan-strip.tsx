import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function PlanStrip({
  income,
  planned,
  savings,
}: {
  income: number;
  planned: number;
  savings: number;
}) {
  const left = income - planned - savings;
  const figures = [
    { label: m.budget_income_expected(), amount: income },
    { label: m.budget_planned_spending(), amount: planned, operator: '−' },
    { label: m.budget_monthly_saving(), amount: savings, operator: '−' },
    {
      label: m.budget_to_assign(),
      amount: left,
      operator: '=',
      className: left < 0 ? 'text-destructive' : 'text-primary',
    },
  ];

  return (
    <dl className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl bg-muted px-6 py-[18px] tabular-nums max-md:flex-col max-md:flex-nowrap max-md:items-stretch max-md:px-4">
      {figures.map(({ label, amount, operator, className }) => (
        <div
          key={label}
          data-operator={operator}
          className={cn(
            'grid items-center gap-x-5 max-md:flex max-md:items-baseline max-md:gap-3',
            operator &&
              'before:row-span-2 before:w-4 before:text-2xl before:leading-none before:text-muted-foreground before:content-[attr(data-operator)] md:grid-cols-[auto_auto]',
          )}
        >
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd
            className={cn(
              'text-xl font-semibold whitespace-nowrap max-md:ml-auto max-[374px]:text-lg',
              className,
            )}
          >
            {formatCurrency(amount)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
