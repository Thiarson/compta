import { createFileRoute } from '@tanstack/react-router';

import { SettingsPage } from '@/pages/Settings';
import { settingsTabs, type SettingsTab } from '@/pages/settings-tabs';

export const Route = createFileRoute('/_authenticated/settings')({
  validateSearch: (search): { tab?: SettingsTab } => ({
    tab: settingsTabs.find((tab) => tab === search.tab),
  }),
  component: SettingsPage,
});
