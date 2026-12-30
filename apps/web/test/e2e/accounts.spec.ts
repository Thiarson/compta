import { expect, test } from '@playwright/test';

import { KNOWN_ISSUES, expectNoA11yViolations } from './support/a11y';
import { createVerifiedUser } from './support/api';
import {
  addAccount,
  addTransaction,
  ar,
  expectHome,
  logIn,
  logOut,
  openPage,
  openSettings,
} from './support/ui';

test('money is followed across accounts and activities, and users never see each other’s data', async ({
  page,
}) => {
  const [alice, bob] = [await createVerifiedUser(), await createVerifiedUser()];
  const row = (name: RegExp) => page.getByRole('row', { name });

  await logIn(page, alice);
  await expectHome(page);
  await addAccount(page, 'Bank');
  await addTransaction(page, { amount: 1000, description: 'Lunch', account: 'Personal' });
  await addTransaction(page, {
    type: 'income',
    amount: 5000,
    description: 'Salary',
    account: 'Bank',
  });

  await openPage(page, 'Transactions');
  await expect(row(/Salary/)).toContainText('Bank');
  await expect(row(/Lunch/)).toContainText('Personal');
  await page.getByRole('combobox', { name: 'Account' }).click();
  await page.getByRole('option', { name: 'Bank' }).click();
  await expect(row(/Lunch/)).toHaveCount(0);
  await expect(row(/Salary/)).toContainText(ar(5000));
  // the filter is in the URL
  await page.reload();
  await expect(row(/Salary/)).toBeVisible();
  await expect(row(/Lunch/)).toHaveCount(0);
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  // a transfer moves money between accounts, without being an expense
  await openPage(page, 'Transactions');
  await addTransaction(page, { type: 'transfer', amount: 300, description: 'Savings' });
  await expect(row(/Savings/)).toContainText('to');
  await expect(row(/Savings/)).toContainText(ar(300));

  // an activity turns the home page into the one of a business
  await openSettings(page, 'Activities');
  await page.getByRole('button', { name: 'Add activity' }).click();
  await page.getByLabel('Activity name').fill('Garden');
  await page.getByRole('dialog').getByRole('button', { name: 'Add activity' }).click();
  await expect(page.getByRole('list', { name: 'Activities' })).toContainText('Garden');
  await addTransaction(page, {
    amount: 700,
    description: 'Seeds',
    activity: 'Garden',
    account: 'Personal',
  });
  await openPage(page, 'Transactions');
  await expect(row(/Seeds/)).toContainText('Garden');
  await openPage(page, 'Home');
  await expect(row(/^Garden/).first()).toContainText(ar(700));
  await expect(row(/^Shared costs/)).toContainText(ar(4000));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await openSettings(page, 'Accounts');
  await page.getByRole('button', { name: 'Edit Personal' }).click();
  await page.getByLabel('Account name').fill('Cash');
  await page.getByLabel('Opening balance (Ar)').fill('20000');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const accounts = page.getByRole('main').getByRole('list', { name: 'Accounts' });
  await expect(accounts).toContainText('Cash');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  // opening 20 000 and salary 5 000, minus 1 000 and 700; the transfer changes nothing
  await openPage(page, 'Bills');
  await expect(page.getByText('Your accounts hold')).toContainText(ar(23300));

  await openSettings(page, 'Accounts');
  await page.getByRole('button', { name: 'Delete Cash' }).click();
  await page.getByLabel(/to confirm/).fill('Cash');
  await page.getByRole('button', { name: 'Delete account' }).click();
  await expect(accounts).not.toContainText('Cash');
  await openPage(page, 'Transactions');
  await expect(row(/Salary/)).toBeVisible();
  await expect(row(/Lunch/)).toHaveCount(0);
  await expect(row(/Savings/)).toContainText('deleted account');

  // the deleted account still counts in the activity report
  await openPage(page, 'Reports');
  await page.getByRole('button', { name: 'Garden', exact: true }).click();
  const report = page.getByRole('region', { name: 'Result by activity' });
  await expect(report.getByRole('row', { name: /Uncategorized/ })).toContainText(ar(700));
  await page.getByRole('button', { name: 'All time' }).click();
  await expect(report.getByRole('row', { name: /Uncategorized/ })).toContainText(ar(700));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await logOut(page);

  await logIn(page, bob);
  await expectHome(page);
  await expect(page.getByText('No transactions recorded yet.')).toBeVisible();
  await openPage(page, 'Transactions');
  await expect(page.getByText('No transactions recorded yet.')).toBeVisible();
  await openSettings(page, 'Accounts');
  await expect(accounts).toContainText('Personal');
  await expect(accounts).not.toContainText('Bank');
});
