import { ItemSelect } from '@/components/item-select';
import { Field, FieldLabel } from '@/components/ui/field';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';

export function TransferAccountFields({
  accounts,
  accountId,
  setAccountId,
  toAccountId,
  setToAccountId,
}: {
  accounts: Account[];
  accountId: string;
  setAccountId: (accountId: string) => void;
  toAccountId: string | null;
  setToAccountId: (accountId: string) => void;
}) {
  const items = accounts.map(({ id, name }) => ({ value: id, label: name }));

  return (
    <>
      <Field>
        <FieldLabel htmlFor="transfer-from">{m.transfer_from()}</FieldLabel>
        <ItemSelect
          id="transfer-from"
          className="w-full"
          items={items}
          value={accountId}
          onValueChange={(id) => id && setAccountId(id)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="transfer-to">{m.transfer_to()}</FieldLabel>
        <ItemSelect
          id="transfer-to"
          className="w-full"
          items={items}
          value={toAccountId}
          onValueChange={(id) => id && setToAccountId(id)}
        />
      </Field>
    </>
  );
}
