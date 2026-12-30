export const settingsTabs = ['accounts', 'activities', 'categories'] as const;

export type SettingsTab = (typeof settingsTabs)[number];
