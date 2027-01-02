import { useState } from 'react';
import { Link } from '@tanstack/react-router';

import { sectionLinkClassName } from '@/components/section-link';
import { Button } from '@/components/ui/button';
import { Chips } from '@/components/ui/chips';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ExtraLines } from '@/features/transaction/components/extra-lines';
import { useIsBusiness } from '@/features/activity/activity.hooks';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { isIncomeOrExpense } from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { onAmountChange } from '@/lib/amount-input';
import { groupDigits, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ReactNode, Ref } from 'react';
import type { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import type { TransactionFormType } from '@/features/transaction/transaction.hooks';

const SHORT_LIST = 5;

const typeLabels = { income: m.income, expense: m.expense, transfer: m.transfer };
const accountLabels = {
  income: m.received_in,
  expense: m.paid_from,
  transfer: m.transfer_from,
};

const expenseFirst = (a: TransactionFormType, b: TransactionFormType) =>
  Number(b === 'expense') - Number(a === 'expense');

export function TransactionFields({
  fields,
  amountRef,
  hasAccount = true,
  onClose,
}: {
  fields: ReturnType<typeof useTransactionFields>['fields'];
  amountRef?: Ref<HTMLInputElement>;
  hasAccount?: boolean;
  onClose: () => void;
}) {
  const { type, accounts, accountId, toAccountId, activities, activityId, date } = fields;
  const { data: transactions = [] } = useTransactions();
  const isMobile = useIsMobile();
  // what is recorded most first
  const types = useIsBusiness() ? fields.types : fields.types.toSorted(expenseFirst);

  const [showAllCategories, setShowAllCategories] = useState(false);

  // the most used first, as the short list holds only a few
  const uses = new Map<string | null, number>();
  for (const { categoryId } of transactions
    .filter(isIncomeOrExpense)
    .flatMap(({ lines }) => lines)) {
    uses.set(categoryId, (uses.get(categoryId) ?? 0) + 1);
  }
  const categories = fields.categories.toSorted(
    (a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0),
  );
  const shownCategories = categories.filter(
    ({ id }, index) => showAllCategories || index < SHORT_LIST || id === fields.categoryId,
  );
  const accountOptions = accounts.map(({ id, name }) => ({ value: id, label: name }));

  const dateField = (
    <Choice id="transaction-date" label={m.date()}>
      <Chips
        labelledBy="transaction-date"
        options={[{ value: toIsoDate(new Date()), label: m.today() }]}
        value={date}
        onValueChange={(value) => value && fields.setDate(value)}
      >
        <Input
          type="date"
          aria-labelledby="transaction-date"
          aria-invalid={fields.showDateError}
          aria-describedby={fields.showDateError ? 'transaction-date-error' : undefined}
          required
          min="2000-01-01"
          max="2999-12-31"
          className="min-h-11 w-auto"
          value={date}
          onChange={(event) => fields.setDate(event.target.value)}
        />
      </Chips>
      {fields.showDateError && (
        <FieldError id="transaction-date-error">{m.invalid_date()}</FieldError>
      )}
    </Choice>
  );

  return (
    <>
      {types.length > 1 && (
        <SegmentedControl
          isFullWidth
          label={m.transaction_type()}
          options={types.map((value) => ({ value, label: typeLabels[value]() }))}
          value={type}
          onValueChange={fields.setType}
        />
      )}

      {activities.length > 0 && type !== 'transfer' && (
        <>
          {dateField}
          <Choice id="transaction-activity" label={m.activity()}>
            <Chips
              labelledBy="transaction-activity"
              options={activities.map(({ id, fullName, isArchived }) => ({
                value: id,
                label: isArchived ? m.activity_archived_named({ name: fullName }) : fullName,
              }))}
              value={activityId}
              onValueChange={fields.setActivityId}
            />
          </Choice>
        </>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="transaction-amount" className="text-base font-semibold">
          {m.amount()}
        </label>
        <div className="flex items-baseline gap-3 border-b-2 border-foreground focus-within:border-ring">
          <input
            id="transaction-amount"
            ref={amountRef}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={groupDigits(fields.amount)}
            onChange={onAmountChange(fields.setAmount)}
            aria-invalid={fields.showAmountError}
            aria-describedby={fields.showAmountError ? 'transaction-amount-error' : undefined}
            className="min-w-0 flex-1 bg-transparent font-heading text-4xl leading-snug font-semibold tabular-nums outline-none placeholder:text-field"
          />
          <span className="font-heading text-2xl text-muted-foreground">Ar</span>
        </div>
        {fields.showAmountError && (
          <FieldError id="transaction-amount-error">{m.amount_error()}</FieldError>
        )}
      </div>

      {type !== 'transfer' && categories.length > 0 && (
        <Choice id="transaction-category" label={m.category()}>
          <Chips
            labelledBy="transaction-category"
            options={shownCategories.map(({ id, name, isArchived }) => ({
              value: id,
              label: isArchived ? m.category_archived_named({ name }) : name,
            }))}
            value={fields.categoryId}
            onValueChange={fields.setCategoryId}
          >
            {shownCategories.length < categories.length && (
              <Button
                variant="text"
                className="px-2"
                aria-label={m.categories_all()}
                onClick={() => setShowAllCategories(true)}
              >
                {m.type_all()}
              </Button>
            )}
          </Chips>
        </Choice>
      )}

      {type !== 'transfer' && categories.length === 0 && (
        <Choice id="transaction-category" label={m.category()}>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {m.categories_none_yet()}
            <Link
              to="/settings"
              search={{ tab: 'categories' }}
              className={sectionLinkClassName}
              replace={isMobile}
              onClick={onClose}
            >
              {m.categories_add_link()}
            </Link>
          </p>
        </Choice>
      )}

      <ExtraLines fields={fields} />

      {accounts.length > 1 && hasAccount && (
        <Choice id="transaction-account" label={accountLabels[type]()}>
          <Chips
            labelledBy="transaction-account"
            options={accountOptions}
            value={accountId}
            onValueChange={(id) => id && fields.setAccountId(id)}
          />
        </Choice>
      )}
      {type === 'transfer' && (
        <Choice id="transaction-to-account" label={m.transfer_to()}>
          <Chips
            labelledBy="transaction-to-account"
            options={accountOptions.filter(({ value }) => value !== accountId)}
            value={toAccountId}
            onValueChange={(id) => id && fields.setToAccountId(id)}
          />
        </Choice>
      )}

      {(activities.length === 0 || type === 'transfer') && dateField}

      <div className="flex flex-col gap-2">
        <label htmlFor="transaction-description" className="text-base font-semibold">
          {m.description_optional()}
        </label>
        <Input
          id="transaction-description"
          maxLength={200}
          value={fields.description}
          onChange={(event) => fields.setDescription(event.target.value)}
          aria-invalid={fields.showDescriptionError}
        />
        {fields.showDescriptionError && <FieldError>{m.invalid_description_short()}</FieldError>}
      </div>
    </>
  );
}

function Choice({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-base font-semibold">
        {label}
      </span>
      {children}
    </div>
  );
}
