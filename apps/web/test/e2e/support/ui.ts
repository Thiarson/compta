import { expect } from '@playwright/test';

import type { Page } from '@playwright/test';

import type { TestUser } from './api';

// Fills the login form and submits it. Each call counts towards the API's 10 logins / minute.
export async function logIn(
  page: Page,
  user: Pick<TestUser, 'email' | 'password'>,
  password = user.password,
) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Login' }).click();
}

export const openPage = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name }).click();

async function openUserMenu(page: Page, item: string) {
  await page.getByRole('button', { name: 'Test User' }).click();
  await page.getByRole('menuitem', { name: item }).click();
}

export async function openSettings(page: Page, tab: string) {
  await openUserMenu(page, 'Settings');
  await page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name: tab }).click();
}

export const expectHome = (page: Page) =>
  expect(page.getByRole('heading', { level: 1, name: /^In your accounts/ })).toBeVisible();

export async function logOut(page: Page) {
  await openUserMenu(page, 'Log out');
  await expect(page).toHaveURL(/\/login/);
}

export async function addAccount(page: Page, name: string) {
  await openSettings(page, 'Accounts');
  await page.getByRole('button', { name: 'Add account' }).click();
  await page.getByLabel('Account name').fill(name);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('button', { name: `Edit ${name}` })).toBeVisible();
}

const labels = { expense: 'Expense', income: 'Income', transfer: 'Transfer' };

export async function addTransaction(
  page: Page,
  {
    type = 'expense',
    amount,
    description,
    category,
    activity,
    account,
  }: {
    type?: keyof typeof labels;
    amount: number;
    description: string;
    category?: string;
    activity?: string;
    account?: string;
  },
) {
  await page.getByRole('button', { name: 'Add transaction' }).click();
  const panel = page.getByRole('dialog', { name: 'Add transaction' });
  const choose = (group: string, name: string) =>
    panel.getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click();

  await choose('Transaction type', labels[type]);
  if (activity) await choose('Activity', activity);
  if (category) await choose('Category', category);
  if (account) await choose(type === 'income' ? 'Received in' : 'Paid from', account);
  await panel.getByLabel('Amount').fill(String(amount));
  await panel.getByLabel('Description (optional)').fill(description);
  await panel.getByRole('button', { name: `Add ${type}` }).click();
  await expect(panel).toBeHidden();
}

// Matches a formatted amount whatever kind of space Intl puts between the digits: 1500 → /1\s500\sAr/
export const ar = (amount: number) =>
  new RegExp(`${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '\\s')}\\sAr`);
