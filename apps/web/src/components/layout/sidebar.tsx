import { PlusIcon, SearchIcon } from 'lucide-react';
import { Link } from '@tanstack/react-router';

import { useAppActions } from '@/components/layout/app-actions';
import { MoneyCalendar } from '@/components/layout/money-calendar';
import { businessNav, personalNav } from '@/components/layout/nav-items';
import { NavLink } from '@/components/layout/nav-link';
import { UserMenu } from '@/components/layout/user-menu';
import { Button } from '@/components/ui/button';
import { useAccount } from '@/features/account/account.hooks';
import { AccountBalances } from '@/features/account/components/account-balances';
import { useIsBusiness } from '@/features/activity/activity.hooks';
import { m } from '@/paraglide/messages';

const shortcutLabel = navigator.userAgent.includes('Mac') ? '⌘K' : 'Ctrl K';

export function Sidebar({ openedDay }: { openedDay: string | null }) {
  const { addTransaction, openSearch } = useAppActions();
  const hasAccounts = (useAccount().data ?? []).length > 0;
  const isBusiness = useIsBusiness();

  return (
    <div className="w-66 shrink-0 border-r">
      <header className="sticky top-0 flex h-svh flex-col">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-5 pb-4">
          <Link
            to="/"
            className="self-start rounded-md px-3 font-heading text-2xl leading-tight font-bold text-primary"
          >
            Compta
          </Link>
          <div className="flex flex-col gap-2">
            <Button disabled={!hasAccounts} onClick={() => addTransaction()}>
              <PlusIcon />
              {m.transaction_add()}
            </Button>
            <button
              type="button"
              disabled={!hasAccounts}
              onClick={() => openSearch()}
              className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg border border-input bg-background px-3 text-left text-base text-muted-foreground disabled:pointer-events-none disabled:opacity-50"
            >
              <SearchIcon aria-hidden="true" className="size-[18px]" />
              <span className="flex-1">{m.search()}</span>
              <kbd aria-hidden="true" className="font-sans text-sm">
                {shortcutLabel}
              </kbd>
            </button>
          </div>
          <nav aria-label={m.nav_main()} className="flex flex-col gap-0.5">
            {(isBusiness ? businessNav : personalNav).map(({ to, label, icon }) => (
              <NavLink key={to} to={to} icon={icon}>
                {label()}
              </NavLink>
            ))}
          </nav>
          <MoneyCalendar openedDay={openedDay} />
          <div className="border-t pt-2">
            <AccountBalances />
          </div>
        </div>
        <div className="mx-4 border-t py-2">
          <UserMenu />
        </div>
      </header>
    </div>
  );
}
