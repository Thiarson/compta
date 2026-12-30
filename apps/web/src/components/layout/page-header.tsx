import type { ReactNode } from 'react';

export function PageHeader({
  title,
  menu,
  children,
}: {
  title: string;
  // stays beside the title on a phone, where the rest goes below
  menu?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <h1 className="text-3xl leading-[1.15] max-md:text-2xl">{title}</h1>
      {menu}
      {children && (
        <div className="flex flex-wrap items-center gap-2 max-md:w-full">{children}</div>
      )}
    </div>
  );
}
