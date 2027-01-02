import { PlusIcon, XIcon } from 'lucide-react';

import { AmountField } from '@/components/amount-field';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CategorySelect } from '@/features/category/components/category-select';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';

export function ExtraLines({
  fields,
}: {
  fields: ReturnType<typeof useTransactionFields>['fields'];
}) {
  const { extras, categories, changeExtra, total } = fields;

  return (
    <div className="flex flex-col gap-3">
      {extras.map((line, index) => {
        const id = `transaction-line-${line.key}`;
        const number = index + 2;
        const { showAmountError, showDescriptionError } = fields.extraErrors(line);

        return (
          <div
            key={line.key}
            role="group"
            aria-label={m.line_number({ number })}
            className="flex flex-col gap-3 rounded-lg border p-3"
          >
            <div className="flex items-end gap-2">
              <Field>
                <FieldLabel htmlFor={`${id}-description`}>{m.line_description()}</FieldLabel>
                <Input
                  id={`${id}-description`}
                  maxLength={200}
                  placeholder={m.line_placeholder()}
                  value={line.description}
                  onChange={(event) => changeExtra(line.key, { description: event.target.value })}
                  aria-invalid={showDescriptionError}
                />
              </Field>
              <Button
                variant="ghost"
                size="icon"
                aria-label={m.line_remove({ number })}
                onClick={() => fields.removeExtra(line.key)}
              >
                <XIcon />
              </Button>
            </div>
            {showDescriptionError && <FieldError>{m.invalid_description_short()}</FieldError>}
            <AmountField
              id={`${id}-amount`}
              value={line.amount}
              onValueChange={(amount) => changeExtra(line.key, { amount })}
              showError={showAmountError}
            />
            {categories.length > 0 && (
              <Field>
                <FieldLabel htmlFor={`${id}-category`}>{m.category()}</FieldLabel>
                <CategorySelect
                  id={`${id}-category`}
                  categories={categories}
                  value={line.categoryId}
                  onValueChange={(categoryId) => changeExtra(line.key, { categoryId })}
                />
              </Field>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          variant="text"
          className="px-2"
          disabled={!fields.canAddExtra}
          onClick={fields.addExtra}
        >
          <PlusIcon />
          {m.line_add()}
        </Button>
        {extras.length > 0 && total !== null && (
          <p className="font-semibold tabular-nums">
            {m.total()} {formatCurrency(total)}
          </p>
        )}
      </div>
    </div>
  );
}
