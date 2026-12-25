import { WalletIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';
import { m } from '@/paraglide/messages';

export function NoAccounts() {
  return (
    <Card className="items-center py-16 text-center">
      <CardContent className="flex flex-col items-center gap-2">
        <WalletIcon className="size-8 text-muted-foreground" />
        <CardTitle>{m.no_accounts_title()}</CardTitle>
        <CardDescription>{m.no_accounts_description()}</CardDescription>
      </CardContent>
    </Card>
  );
}
