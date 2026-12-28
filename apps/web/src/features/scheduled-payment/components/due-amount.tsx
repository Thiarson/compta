import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function DueAmount({ amount, isApproximate }: { amount: number; isApproximate: boolean }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {isApproximate && (
        <>
          <span aria-hidden="true">~ </span>
          <span className="sr-only">{m.about()} </span>
        </>
      )}
      {formatCurrency(amount)}
    </span>
  );
}
