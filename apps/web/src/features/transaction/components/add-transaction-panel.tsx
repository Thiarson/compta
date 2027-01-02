import { Button } from '@/components/ui/button';
import { DiscardDialog } from '@/components/ui/discard-dialog';
import { FieldError } from '@/components/ui/field';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { sumAmounts } from '@/features/budget/budget.utils';
import { TransactionFields } from '@/features/transaction/components/transaction-fields';
import { useAddTransactionForm } from '@/features/transaction/hooks/use-add-transaction-form';
import { useTransactionEffect } from '@/features/transaction/hooks/use-transaction-effect';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { errorMessage } from '@/lib/api-error';
import { parseAmount } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';

const submitLabels = {
  income: m.income_add,
  expense: m.expense_add,
  transfer: m.transfer_add,
};

export function AddTransactionPanel({
  open,
  onOpenChange,
  ...props
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
  defaultDate?: string;
}) {
  const form = useAddTransactionForm({ onOpenChange, ...props });
  const { requestOpenChange, discardDialog } = useDiscardGuard({
    open,
    onOpenChange,
    // the choices are quick to make again, and stay after adding one
    values: [form.fields.amount, form.fields.extras, form.fields.description],
  });

  return (
    <Sheet open={open} onOpenChange={requestOpenChange}>
      {/* autoFocus would take the focus before the panel knows where to give it back */}
      <SheetContent initialFocus={form.amountRef}>
        <SheetHeader>
          <SheetTitle>{m.transaction_add()}</SheetTitle>
        </SheetHeader>
        <AddTransactionForm {...form} onClose={() => onOpenChange(false)} />
        <DiscardDialog {...discardDialog} />
      </SheetContent>
    </Sheet>
  );
}

function AddTransactionForm({
  fields,
  amountRef,
  added,
  isSubmitDisabled,
  error,
  handleSubmit,
  addAnother,
  onClose,
}: ReturnType<typeof useAddTransactionForm> & { onClose: () => void }) {
  const spent = fields.type === 'transfer' ? fields.extras : [fields, ...fields.extras];
  const spentLines = spent.map(({ categoryId, amount }) => ({
    categoryId,
    amount: parseAmount(amount) ?? 0,
  }));
  const effect = useTransactionEffect({
    ...fields,
    amount: fields.type === 'transfer' ? sumAmounts(spentLines) : fields.total,
    lines: spentLines,
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <TransactionFields fields={fields} amountRef={amountRef} onClose={onClose} />

      <div className="flex flex-col gap-2.5">
        <p
          aria-live="polite"
          className="rounded-lg bg-accent px-3.5 py-2.5 text-base tabular-nums empty:hidden"
        >
          {effect}
        </p>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <div className="grid gap-2 sm:grid-cols-2">
          <Button type="submit" size="lg" disabled={isSubmitDisabled}>
            {submitLabels[fields.type]()}
          </Button>
          <Button
            variant="outline-primary"
            size="lg"
            disabled={isSubmitDisabled}
            onClick={addAnother}
          >
            {m.add_another()}
          </Button>
        </div>
      </div>

      {added.length > 0 && (
        <section aria-label={m.added_just_now()} className="border-t pt-4 text-sm">
          <h3 className="font-semibold">{m.added_just_now()}</h3>
          <ul>
            {added.map(({ id, text, amount }) => (
              <li key={id} className="flex justify-between gap-3 py-1.5">
                <span className="min-w-0 wrap-anywhere">{text}</span>
                <span className="font-semibold whitespace-nowrap tabular-nums">{amount}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </form>
  );
}
