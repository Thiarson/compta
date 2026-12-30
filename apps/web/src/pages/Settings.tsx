import { getRouteApi, Link } from '@tanstack/react-router';

import { PageHeader } from '@/components/layout/page-header';
import { AccountSettings } from '@/features/account/components/account-settings';
import { ActivitySettings } from '@/features/activity/components/activity-settings';
import { CategorySettings } from '@/features/category/components/category-settings';
import { settingsTabs, type SettingsTab } from '@/pages/settings-tabs';
import { m } from '@/paraglide/messages';

const labels: Record<SettingsTab, () => string> = {
  accounts: m.accounts,
  categories: m.categories,
  activities: m.activities,
};
const contents = {
  accounts: AccountSettings,
  categories: CategorySettings,
  activities: ActivitySettings,
};

const route = getRouteApi('/_authenticated/settings');

export function SettingsPage() {
  const { tab = 'accounts' } = route.useSearch();
  const Content = contents[tab];

  return (
    <>
      <PageHeader title={m.settings()} />
      <nav
        aria-label={m.settings()}
        className="-mt-4 flex gap-x-7 overflow-x-auto border-b whitespace-nowrap"
      >
        {settingsTabs.map((name) => (
          <Link
            key={name}
            to="/settings"
            search={{ tab: name }}
            aria-current={name === tab ? 'page' : undefined}
            className="flex min-h-12 items-center border-b-[3px] border-transparent font-medium text-muted-foreground -outline-offset-3 hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:font-semibold aria-[current=page]:text-foreground"
          >
            {labels[name]()}
          </Link>
        ))}
      </nav>
      <Content />
    </>
  );
}
