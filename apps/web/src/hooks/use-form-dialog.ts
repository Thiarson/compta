import { useState } from 'react';

// State of a dialog that edits the given item, or adds one when there is none.
export function useFormDialog<Item>() {
  // a new key per opening gives the dialog a fresh form
  const [state, setState] = useState<{ key: number; open: boolean; item?: Item }>({
    key: 0,
    open: false,
  });

  return {
    ...state,
    show: (item?: Item) => setState(({ key }) => ({ key: key + 1, open: true, item })),
    setOpen: (open: boolean) => setState((current) => ({ ...current, open })),
  };
}
