import { Link } from '@tanstack/react-router';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function NavLink({
  to,
  icon: Icon,
  onClick,
  replace,
  children,
}: {
  to: string;
  icon: LucideIcon;
  onClick?: () => void;
  replace?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      replace={replace}
      activeOptions={{ exact: to === '/', includeSearch: false }}
      className="flex min-h-10 items-center gap-3 rounded-lg px-3 font-medium hover:bg-background/60 data-[status=active]:bg-background data-[status=active]:font-semibold data-[status=active]:text-primary max-md:min-h-11 max-md:data-[status=active]:bg-accent"
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      {children}
    </Link>
  );
}
