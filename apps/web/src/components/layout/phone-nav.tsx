import { useState } from 'react';
import {
  CalendarDaysIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  type LucideIcon,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';

import { useAppActions } from '@/components/layout/app-actions';
import { MoneyCalendar } from '@/components/layout/money-calendar';
import { businessNav, personalNav, type NavItem } from '@/components/layout/nav-items';
import { NavLink } from '@/components/layout/nav-link';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAccount } from '@/features/account/account.hooks';
import { AccountBalances } from '@/features/account/components/account-balances';
import { useIsBusiness } from '@/features/activity/activity.hooks';
import { useAuthenticatedSession, useLogout } from '@/features/auth/auth.hooks';
import { languages } from '@/lib/languages';
import { m } from '@/paraglide/messages';
import { getLocale, setLocale } from '@/paraglide/runtime';

const TABS = 4;

export function PhoneTopBar({ openedDay }: { openedDay: string | null }) {
  const { openSearch } = useAppActions();
  const hasAccounts = (useAccount().data ?? []).length > 0;
  const isBusiness = useIsBusiness();
  const { data: user } = useAuthenticatedSession();
  const logout = useLogout();
  const [opened, setOpened] = useState<'calendar' | 'menu' | null>(null);
  const close = () => setOpened(null);

  return (
    <header className="flex items-center gap-1 px-4 pt-4">
      <Link
        to="/"
        className="mr-auto rounded-md font-heading text-2xl leading-tight font-bold text-primary"
      >
        Compta
      </Link>
      <Button
        variant="ghost"
        size="icon"
        aria-label={m.search()}
        disabled={!hasAccounts}
        onClick={() => openSearch()}
      >
        <SearchIcon className="size-5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={m.calendar()}
        onClick={() => setOpened('calendar')}
      >
        <CalendarDaysIcon className="size-5" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={m.menu()} onClick={() => setOpened('menu')}>
        <MenuIcon className="size-5" />
      </Button>

      <Sheet open={opened === 'calendar'} onOpenChange={close}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{m.calendar()}</SheetTitle>
          </SheetHeader>
          <MoneyCalendar openedDay={openedDay} onOpenDay={close} />
        </SheetContent>
      </Sheet>
      <Sheet open={opened === 'menu'} onOpenChange={close}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{m.menu()}</SheetTitle>
          </SheetHeader>
          {/* the links replace the history entry of the menu */}
          <nav aria-label={m.menu()} className="flex flex-col gap-0.5">
            {(isBusiness ? businessNav : personalNav).slice(TABS).map(({ to, label, icon }) => (
              <NavLink key={to} to={to} icon={icon} replace onClick={close}>
                {label()}
              </NavLink>
            ))}
            <NavLink to="/settings" icon={SettingsIcon} replace onClick={close}>
              {m.settings()}
            </NavLink>
          </nav>
          <div className="border-t pt-2">
            <AccountBalances />
          </div>
          <section aria-label={m.profile()} className="flex flex-col gap-4 border-t px-3 pt-5">
            <div className="wrap-anywhere">
              <p className="font-medium">{user.username}</p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
            <SegmentedControl
              isFullWidth
              label={m.language()}
              options={languages}
              value={getLocale()}
              onValueChange={(locale) => setLocale(locale)}
            />
            <Button variant="outline" disabled={logout.isPending} onClick={() => logout.mutate()}>
              <LogOutIcon />
              {m.log_out()}
            </Button>
          </section>
        </SheetContent>
      </Sheet>
    </header>
  );
}

export function PhoneBottomNav() {
  const { addTransaction } = useAppActions();
  const hasAccounts = (useAccount().data ?? []).length > 0;
  const tabs = (useIsBusiness() ? businessNav : personalNav).slice(0, TABS);

  return (
    <nav
      aria-label={m.nav_main()}
      className="sticky bottom-0 z-10 grid grid-cols-[1fr_1.25fr_1fr_1fr_1fr] items-center border-t bg-background px-1 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      {tabs.slice(0, 2).map((item) => (
        <Tab key={item.to} {...item} />
      ))}
      <button
        type="button"
        aria-label={m.transaction_add()}
        disabled={!hasAccounts}
        onClick={() => addTransaction()}
        className="flex size-14 cursor-pointer items-center justify-center justify-self-center rounded-2xl bg-primary text-primary-foreground disabled:pointer-events-none disabled:opacity-50"
      >
        <PlusIcon aria-hidden="true" className="size-6" />
      </button>
      {tabs.slice(2).map((item) => (
        <Tab key={item.to} {...item} />
      ))}
    </nav>
  );
}

function Tab({ to, label, shortLabel = label, icon }: NavItem) {
  const Icon: LucideIcon = icon;

  return (
    <Link
      to={to}
      activeOptions={{ exact: to === '/', includeSearch: false }}
      className="flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-sm max-[374px]:text-xs font-semibold text-muted-foreground data-[status=active]:text-primary"
    >
      <Icon aria-hidden="true" className="size-[22px]" />
      <span className="max-w-full truncate">{shortLabel()}</span>
    </Link>
  );
}
