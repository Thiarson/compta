import { useCallback, useState } from 'react';

export function useFormDialog<Item>() {
  // a new key per opening gives the dialog a fresh form
  const [state, setState] = useState<{ key: number; open: boolean; item?: Item }>({
    key: 0,
    open: false,
  });
  const show = useCallback(
    (item?: Item) => setState(({ key }) => ({ key: key + 1, open: true, item })),
    [],
  );

  return {
    ...state,
    show,
    setOpen: (open: boolean) => setState((current) => ({ ...current, open })),
  };
}
