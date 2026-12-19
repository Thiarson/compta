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
import { ChevronsUpDownIcon, PlusIcon, Trash2Icon, WalletIcon } from 'lucide-react';

export function AccountSwitcher() {
  const { isMobile } = useSidebar();
  const {
    accounts,
    activeAccount,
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
                {activeAccount?.category ?? 'Add an account'}
              </span>
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            {accounts.length > 0 && (
              <>
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-xs text-muted-foreground">
                    Accounts
                  </DropdownMenuLabel>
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
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          className="text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/account-item:opacity-100 hover:text-destructive focus-visible:opacity-100"
                          aria-label={`Delete ${account.category}`}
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
                <div className="font-medium text-muted-foreground">Add account</div>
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
