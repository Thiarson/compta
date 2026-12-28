import { expect, test } from '@playwright/test';

import { KNOWN_ISSUES, expectNoA11yViolations } from './support/a11y';
import { createVerifiedUser } from './support/api';
import { accountIdFromUrl, addAccount, addTransaction, ar, logIn, logOut } from './support/ui';

test('accounts keep their own transactions, and users never see each other’s data', async ({
  page,
}) => {
  const [alice, bob] = [await createVerifiedUser(), await createVerifiedUser()];

  // --- Alice: two accounts, each with its own transactions
  await logIn(page, alice);
  await expect(page.getByRole('button', { name: 'Personal' })).toBeVisible();
  await addTransaction(page, { amount: 1000, description: 'Lunch' });

  await addAccount(page, 'Bank', 'Personal');
  const bankId = accountIdFromUrl(page);
  await addTransaction(page, { type: 'income', amount: 5000, description: 'Salary' });
  await expect(page.getByRole('cell', { name: 'Lunch' })).toHaveCount(0);
  await expect(page.getByText(ar(5000)).first()).toBeVisible();

  await page.getByRole('button', { name: 'Bank' }).click();
  await page.getByRole('menuitem', { name: /Personal/ }).click();
  await expect(page.getByRole('cell', { name: 'Lunch' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Salary' })).toHaveCount(0);

  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  // --- an activity follows money across accounts
  await page.getByRole('link', { name: 'Activities' }).click();
  await page.getByRole('button', { name: 'Add activity' }).click();
  await page.getByLabel('Activity name').fill('Garden');
  await page.getByRole('dialog').getByRole('button', { name: 'Add activity' }).click();
  await expect(page.getByRole('list', { name: 'Your activities' })).toContainText('Garden');
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await addTransaction(page, { amount: 700, description: 'Seeds', activity: 'Garden' });
  await expect(page.getByRole('row', { name: /Seeds/ })).toContainText('Garden');

  // --- a transfer moves money between accounts, without being an expense
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Add transaction' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Type').click();
  await page.getByRole('option', { name: 'Transfer' }).click();
  await dialog.getByLabel('Amount (Ar)').fill('300');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await dialog.getByRole('button', { name: 'Add transaction' }).click();
  await expect(page.getByRole('row', { name: /To Bank/ })).toContainText(ar(300));

  // --- renaming an account keeps its transactions, and it can start with some money
  await page.getByRole('button', { name: 'Personal' }).click();
  await page.getByRole('button', { name: 'Edit Personal' }).click();
  await page.getByLabel('Account name').fill('Cash');
  await page.getByLabel('Opening balance (Ar)').fill('20000');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('button', { name: 'Cash', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Lunch' })).toBeVisible();
  await expect(page.getByRole('row', { name: /Opening balance/ })).toContainText(ar(20000));
  // 20 000 - 1 000 - 700 - 300
  await expect(page.getByRole('region', { name: 'Balances' })).toContainText(ar(18000));

  // --- deleting the open account moves on to the other one, data intact
  await page.getByRole('button', { name: 'Cash', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Cash' }).click();
  await page.getByLabel(/to confirm/).fill('Cash');
  await page.getByRole('button', { name: 'Delete account' }).click();

  await expect(page).toHaveURL(new RegExp(`/accounts/${bankId}$`));
  await expect(page.getByRole('cell', { name: 'Salary' })).toBeVisible();
  await expect(page.getByRole('row', { name: /From deleted account/ })).toContainText(ar(300));

  // --- the deleted account still counts in the activity report
  await page.getByRole('link', { name: 'Activities' }).click();
  await page.getByRole('button', { name: 'Garden', exact: true }).click();
  await expect(page.getByRole('row', { name: /Uncategorized/ })).toContainText(ar(700));
  await page.getByRole('button', { name: 'All time' }).click();
  await expect(page.getByRole('row', { name: /Uncategorized/ })).toContainText(ar(700));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await logOut(page);

  // --- Bob: sees only his own data, and cannot open Alice's account by its URL
  await logIn(page, bob);
  await expect(page.getByRole('button', { name: 'Personal' })).toBeVisible();
  const bobAccountId = accountIdFromUrl(page);
  await expect(page.getByText('Salary')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Bank' })).toHaveCount(0);

  await page.goto(`/accounts/${bankId}`);
  await expect(page).toHaveURL(new RegExp(`/accounts/${bobAccountId}$`));
});
