import { useState } from 'react';

import type { Debt } from '@/features/debt/debt.hooks';

export function useDebtDetails(debt?: Debt) {
  const [name, setName] = useState(debt?.name ?? '');
  const [dueDate, setDueDate] = useState(debt?.dueDate ?? '');
  const [note, setNote] = useState(debt?.note ?? '');
  const [touched, setTouched] = useState(false);

  const trimmedName = name.trim();
  const isNameValid = trimmedName.length >= 2;

  function validate() {
    setTouched(true);
    if (!isNameValid) return null;

    return { name: trimmedName, dueDate: dueDate || null, note: note.trim() || null };
  }

  return {
    fields: {
      name,
      setName,
      dueDate,
      setDueDate,
      note,
      setNote,
      showNameError: touched && !isNameValid,
    },
    validate,
  };
}
