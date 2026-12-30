import { ChevronsUpDownIcon, CircleUserRoundIcon, LogOutIcon, SettingsIcon } from 'lucide-react';
import { Link } from '@tanstack/react-router';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuthenticatedSession, useLogout } from '@/features/auth/auth.hooks';
import { languages } from '@/lib/languages';
import { m } from '@/paraglide/messages';
import { getLocale, setLocale } from '@/paraglide/runtime';

export function UserMenu() {
  const { data: user } = useAuthenticatedSession();
  const logout = useLogout();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left font-medium hover:bg-background/60 data-popup-open:bg-background">
        <CircleUserRoundIcon aria-hidden="true" className="size-5 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{user.username}</span>
        <ChevronsUpDownIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="truncate px-3 py-2 text-sm">{user.email}</DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuItem render={<Link to="/settings" />}>
          <SettingsIcon />
          {m.settings()}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {/* reloads the page, so every text and date is rendered in the new language */}
        <DropdownMenuRadioGroup
          aria-label={m.language()}
          value={getLocale()}
          onValueChange={(locale) => setLocale(locale)}
        >
          {languages.map(({ value, label }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              lang={value}
              className="px-3 py-2.5 text-base"
            >
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={logout.isPending} onClick={() => logout.mutate()}>
          <LogOutIcon />
          {m.log_out()}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
