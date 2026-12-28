import { useState } from 'react';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { MoneyFlowChart } from '@/features/transaction/components/money-flow-chart';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { FlowView } from '@/features/transaction/components/money-flow-chart';
import type { FlowBucket } from '@/features/transaction/money-flow';

export function MoneyFlowCard({
  buckets,
  withBalance,
  onOpen,
}: {
  buckets: FlowBucket[];
  withBalance: boolean;
  // opens the month or year of a column; weeks have no view of their own
  onOpen?: (start: Date) => void;
}) {
  const [chosenView, setChosenView] = useState<FlowView>('flow');
  const view = withBalance ? chosenView : 'flow';

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle level={2}>{m.money_flow()}</CardTitle>
        {withBalance && (
          <SegmentedControl
            label={m.money_flow_view()}
            options={[
              { value: 'flow', label: m.money_flow_in_out() },
              { value: 'balance', label: m.money_flow_balance() },
            ]}
            value={view}
            onValueChange={setChosenView}
          />
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <MoneyFlowChart buckets={buckets} view={view} onOpen={onOpen} />
        {view === 'flow' && (
          <ul
            aria-label={m.money_flow_legend()}
            className="flex gap-4 text-xs text-muted-foreground"
          >
            <LegendItem label={m.type_income()} color="bg-chart-income" />
            <LegendItem label={m.type_expense()} color="bg-chart-expense" />
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function LegendItem({ label, color }: { label: string; color: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className={cn('size-2.5 rounded-xs', color)} />
      {label}
    </li>
  );
}
