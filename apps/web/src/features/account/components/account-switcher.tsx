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
import { AccountDialog } from '@/features/account/components/account-dialog';
import { DeleteAccountDialog } from '@/features/account/components/delete-account-dialog';
import { useAccountSwitcher } from '@/features/account/hooks/use-account-switcher';
import { cn, formatCurrency } from '@/lib/utils';
import { ChevronsUpDownIcon, PencilIcon, PlusIcon, Trash2Icon, WalletIcon } from 'lucide-react';
import { m } from '@/paraglide/messages';

const accountActionClassName =
  'text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/account-item:opacity-100 focus-visible:opacity-100';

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
    formDialog,
    requestEdit,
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
                {activeAccount?.name ?? m.account_add_first()}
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
                      <DropdownMenuLabel className="flex justify-between gap-4 pr-18 pl-2 text-sm text-foreground">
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
                      <span className="flex-1 truncate">{account.name}</span>
                      {balances && <Balance amount={balances.byAccountId.get(account.id) ?? 0} />}
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className={accountActionClassName}
                        aria-label={m.account_edit_named({ name: account.name })}
                        onClick={(event) => requestEdit(event, account)}
                      >
                        <PencilIcon />
                      </Button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className={cn(accountActionClassName, 'hover:text-destructive')}
                          aria-label={m.account_delete_named({ name: account.name })}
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
              <DropdownMenuItem className="gap-2 p-2" onClick={() => formDialog.show()}>
                <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                  <PlusIcon className="size-4" />
                </div>
                <div className="font-medium text-muted-foreground">{m.account_add()}</div>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
      <AccountDialog
        key={formDialog.key}
        account={formDialog.item}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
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
