import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

import { KNOWN_ISSUES, expectNoA11yViolations } from './support/a11y';
import { newEmail, waitForEmailLink } from './support/api';
import { accountIdFromUrl, addTransaction, ar } from './support/ui';

test('a new user signs up, verifies their email, picks categories, records and edits a transaction, and exports it', async ({
  page,
}) => {
  const email = newEmail();

  await page.goto('/signup');
  await page.getByLabel('Username').fill('Jane Doe');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('correct-horse-1');
  await page.getByLabel('Confirm Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page.getByText('Verify your email')).toBeVisible();

  await page.goto(await waitForEmailLink(email, 'Verify your Compta email'));
  await expect(page.getByText('Email verified')).toBeVisible();
  await page.getByRole('button', { name: 'Continue to dashboard' }).click();

  // every new account comes with a default "Personal" account
  await expect(page.getByRole('button', { name: 'Personal' })).toBeVisible();
  expect(accountIdFromUrl(page)).toBeTruthy();

  await page.getByRole('link', { name: 'Categories' }).click();
  await page.getByRole('button', { name: 'Add the Personal set' }).click();
  await expect(page.getByRole('list', { name: 'Expense categories' })).toContainText('Food');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await page.getByRole('link', { name: 'Dashboard' }).click();

  await addTransaction(page, { amount: 1500, description: 'Lunch', category: 'Food' });
  await expect(page.getByRole('row', { name: /Lunch/ })).toContainText('Food');

  await expect(page.getByRole('row', { name: /Lunch/ })).toContainText(ar(1500));

  await page.getByRole('button', { name: 'Edit transaction' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit transaction' });
  await dialog.getByLabel('Amount (Ar)').fill('1800');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Lunch/ })).toContainText(ar(1800));
  // saved by the API, not only on screen
  await page.reload();
  await expect(page.getByRole('row', { name: /Lunch/ })).toContainText(ar(1800));

  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('combobox', { name: 'Search transactions' }).fill('lun');
  await page.getByRole('option', { name: /Lunch/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: email }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('menuitem', { name: 'Export' }).click();
  const download = await downloading;

  expect(download.suggestedFilename()).toMatch(/^compta-\d{4}-\d{2}-\d{2}\.xlsx$/);
  // an xlsx file is a zip archive, which starts with "PK"
  const file = await readFile(await download.path());
  expect(file.subarray(0, 2).toString()).toBe('PK');
});
