import { WalletIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';

export function NoAccounts() {
  return (
    <Card className="items-center py-16 text-center">
      <CardContent className="flex flex-col items-center gap-2">
        <WalletIcon className="size-8 text-muted-foreground" />
        <CardTitle>No accounts yet</CardTitle>
        <CardDescription>
          Add your first account from the sidebar to start tracking your finances.
        </CardDescription>
      </CardContent>
    </Card>
  );
}
