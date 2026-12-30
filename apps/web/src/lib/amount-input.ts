import { MAX_AMOUNT } from '@compta/contracts';

import { groupDigits } from '@/lib/utils';

import type { ChangeEvent } from 'react';

const isKept = (character: string) => /[\d-]/.test(character);

// For a text field showing `groupDigits(value)`: gives the amount without its spaces.
export const onAmountChange =
  (onValueChange: (value: string) => void, { allowNegative = false } = {}) =>
  ({ target: input }: ChangeEvent<HTMLInputElement>) => {
    // an ariary has no cents, though a pasted amount may
    const text = input.value.replace(/[.,]\d{0,2}$/, '').replace('−', '-');
    const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (Number(digits) > MAX_AMOUNT) return;

    const value = (allowNegative && text.trim().startsWith('-') ? '-' : '') + digits;
    const caret = [...input.value.slice(0, input.selectionStart ?? undefined)].filter(
      isKept,
    ).length;
    onValueChange(value);

    // the spaces move as one types: without this, the caret would jump to the end
    const grouped = groupDigits(value);
    let position = 0;
    for (let kept = 0; kept < caret && position < grouped.length; position++) {
      if (isKept(grouped[position])) kept++;
    }
    input.value = grouped;
    input.setSelectionRange(position, position);
  };
