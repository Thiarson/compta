import { Button } from '@/components/ui/button';
import { DueList, type DueActions } from '@/features/scheduled-payment/components/due-list';
import { periodLabel } from '@/features/transaction/transaction.utils';
import { fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { groupDues } from '@/features/scheduled-payment/scheduled-payment.utils';

export function DueLists({
  dues,
  selectedDay,
  onShowAll,
  ...actions
}: {
  dues: ReturnType<typeof groupDues>;
  selectedDay: string | undefined;
  onShowAll: () => void;
} & DueActions) {
  const { all, late, soon, later } = dues;

  if (selectedDay) {
    const onSelectedDay = all.filter(({ date }) => date === selectedDay);

    return (
      <>
        <DueList
          title={periodLabel('day', fromIsoDate(selectedDay))}
          dues={onSelectedDay}
          {...actions}
        />
        {onSelectedDay.length === 0 && (
          <p className="text-muted-foreground">{m.upcoming_none_that_day()}</p>
        )}
        <Button variant="outline" size="sm" className="self-start" onClick={onShowAll}>
          {m.upcoming_show_all()}
        </Button>
      </>
    );
  }

  return (
    <>
      <DueList title={m.upcoming_late()} isLate dues={late} {...actions} />
      <DueList title={m.upcoming_next_30_days()} dues={soon} {...actions} />
      {late.length + soon.length === 0 && (
        <p className="text-muted-foreground">{m.upcoming_none_soon()}</p>
      )}
      <DueList title={m.upcoming_later()} dues={later} {...actions} />
    </>
  );
}
