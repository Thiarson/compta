import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { AddAccountDialog } from '@/features/account/components/add-account-dialog';
import { DeleteAccountDialog } from '@/features/account/components/delete-account-dialog';
import { useAccountSwitcher } from '@/features/account/hooks/use-account-switcher';
import { cn, formatCurrency } from '@/lib/utils';
import { ChevronsUpDownIcon, PlusIcon, Trash2Icon, WalletIcon } from 'lucide-react';
import { m } from '@/paraglide/messages';

function Balance({ amount }: { amount: number }) {
  return (
    <span className={cn('tabular-nums', amount < 0 && 'text-destructive')}>
      {formatCurrency(amount)}
    </span>
  );
}

export function AccountSwitcher() {
  const { isMobile } = useSidebar();
  const {
    accounts,
    activeAccount,
    balances,
    addAccountKey,
    addAccountOpen,
    setAddAccountOpen,
    openAddAccount,
    deleteTarget,
    requestDelete,
    handleDeleteOpenChange,
    handleAccountDeleted,
    selectAccount,
  } = useAccountSwitcher();

  if (!accounts) {
    return null;
  }

  const canDelete = accounts.length > 1;
  // With a single account the total would only repeat its balance.
  const total = accounts.length > 1 ? balances?.total : undefined;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
              />
            }
          >
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              <WalletIcon className="size-4" />
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">
                {activeAccount?.category ?? m.account_add_first()}
              </span>
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit min-w-56"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            {accounts.length > 0 && (
              <>
                <DropdownMenuGroup>
                  {total === undefined ? (
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      {m.accounts()}
                    </DropdownMenuLabel>
                  ) : (
                    <>
                      <DropdownMenuLabel className="flex justify-between gap-4 pr-10 pl-2 text-sm text-foreground">
                        <span>{m.total()}</span>
                        <Balance amount={total} />
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {accounts.map((account) => (
                    <DropdownMenuItem
                      key={account.id}
                      onClick={() => selectAccount(account.id)}
                      className="group/account-item gap-2 p-2"
                    >
                      <div className="flex size-6 items-center justify-center rounded-md border">
                        <WalletIcon className="size-4" />
                      </div>
                      <span className="flex-1 truncate">{account.category}</span>
                      {balances && <Balance amount={balances.byAccountId.get(account.id) ?? 0} />}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/account-item:opacity-100 hover:text-destructive focus-visible:opacity-100"
                          aria-label={m.account_delete_named({ name: account.category })}
                          onClick={(event) => requestDelete(event, account)}
                        >
                          <Trash2Icon />
                        </Button>
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuGroup>
              <DropdownMenuItem className="gap-2 p-2" onClick={openAddAccount}>
                <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                  <PlusIcon className="size-4" />
                </div>
                <div className="font-medium text-muted-foreground">{m.account_add()}</div>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
      <AddAccountDialog
        key={addAccountKey}
        open={addAccountOpen}
        onOpenChange={setAddAccountOpen}
        onCreated={selectAccount}
      />
      <DeleteAccountDialog
        key={deleteTarget?.id}
        account={deleteTarget}
        onOpenChange={handleDeleteOpenChange}
        onDeleted={handleAccountDeleted}
      />
    </SidebarMenu>
  );
}
