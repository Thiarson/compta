import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

import { KNOWN_ISSUES, expectNoA11yViolations } from './support/a11y';
import { newEmail, waitForEmailLink } from './support/api';
import { accountIdFromUrl, addTransaction, ar } from './support/ui';

test('a new user signs up, verifies their email, picks categories, records and edits a transaction, exports it, pays a planned payment, repays a debt, sets a budget, and saves for a project', async ({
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
  await expect(dialog.getByLabel('Date')).not.toHaveValue('');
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

  await page.getByRole('link', { name: 'Upcoming', exact: true }).click();
  await page.getByRole('button', { name: 'Add payment' }).click();
  const paymentDialog = page.getByRole('dialog', { name: 'Add payment' });
  await paymentDialog.getByLabel('Name').fill('Internet');
  await paymentDialog.getByLabel('Amount (Ar)').fill('95000');
  await paymentDialog.getByLabel('The amount changes each time').check();
  await paymentDialog.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Phone and internet' }).click();
  await paymentDialog.getByRole('button', { name: 'Add payment' }).click();
  await expect(paymentDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'Next 30 days' })).toContainText('Internet');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await page.getByRole('button', { name: '12 months' }).click();
  await expect(page.getByRole('list', { name: 'By month' }).getByRole('group')).toHaveCount(12);
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await page.getByRole('button', { name: '30 days' }).click();

  await page
    .getByRole('button', { name: /Pay Internet/ })
    .first()
    .click();
  const payDialog = page.getByRole('dialog', { name: 'Pay Internet' });
  await payDialog.getByLabel('Real amount (Ar)').fill('97000');
  await payDialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(payDialog).toBeHidden();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('row', { name: /Internet/ })).toContainText(ar(97000));

  await page.getByRole('link', { name: 'Debts' }).click();
  await page.getByRole('button', { name: 'Add debt' }).click();
  const debtDialog = page.getByRole('dialog', { name: 'Add debt' });
  await debtDialog.getByRole('button', { name: 'I borrowed' }).click();
  await debtDialog.getByLabel('Amount (Ar)').fill('50000');
  await debtDialog.getByLabel('Person or bank').fill('Rakoto');
  await debtDialog.getByRole('button', { name: 'Add debt' }).click();
  await expect(debtDialog).toBeHidden();
  await page.getByRole('button', { name: 'Repayment: Rakoto' }).click();
  const repayDialog = page.getByRole('dialog', { name: 'Repayment: Rakoto' });
  await repayDialog.getByLabel('Amount paid (Ar)').fill('22000');
  await repayDialog.getByLabel('Including interest (Ar, optional)').fill('2000');
  await repayDialog.getByRole('button', { name: 'Record repayment' }).click();
  await expect(repayDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'Debts' })).toContainText(ar(30000));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('row', { name: /Rakoto.*Debt/ }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Budget', exact: true }).click();
  await page.getByRole('button', { name: 'Create my budget' }).click();
  const budgetDialog = page.getByRole('dialog', { name: 'Create my budget' });
  await budgetDialog.getByLabel('Expected income (Ar)').fill('5000');
  await budgetDialog.getByLabel('Food (Ar)').fill('1000');
  await budgetDialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(budgetDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'Planned', exact: true })).toContainText(ar(800));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await addTransaction(page, { type: 'income', amount: 200000, description: 'Salary' });

  await page.getByRole('link', { name: 'Projects', exact: true }).click();
  await page.getByRole('button', { name: 'Add project' }).click();
  const projectDialog = page.getByRole('dialog', { name: 'Add project' });
  await projectDialog.getByLabel('Project name').fill('Laptop');
  await projectDialog.getByLabel('Amount to reach (Ar)').fill('100000');
  await projectDialog.getByRole('button', { name: 'Add project' }).click();
  await expect(projectDialog).toBeHidden();
  await page.getByRole('button', { name: 'Add or take back: Laptop' }).click();
  const moveDialog = page.getByRole('dialog', { name: 'Laptop' });
  await moveDialog.getByLabel('Amount (Ar)').fill('25000');
  await moveDialog.getByRole('button', { name: 'Add money' }).click();
  await expect(moveDialog).toBeHidden();
  await expect(page.getByRole('progressbar', { name: 'Set aside for Laptop' })).toHaveAttribute(
    'aria-valuenow',
    '25000',
  );
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await page.getByRole('button', { name: 'More for Laptop' }).click();
  await page.getByRole('menuitem', { name: 'Finish project' }).click();
  const finishDialog = page.getByRole('dialog', { name: 'Finish Laptop' });
  await finishDialog.getByRole('button', { name: 'Finish project' }).click();
  await expect(finishDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'Finished' })).toContainText('Laptop');
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('row', { name: /Laptop/ })).toContainText(ar(25000));
  const plan = page.getByRole('region', { name: 'My plan' });
  await expect(plan).toContainText('Available to spend');
  await expect(plan.getByRole('progressbar', { name: 'Budget spent this month' })).toBeVisible();
  await page.getByRole('group', { name: 'Money flow view' }).getByText('Balance').click();
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
});
