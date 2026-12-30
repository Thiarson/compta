import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

import { KNOWN_ISSUES, expectNoA11yViolations } from './support/a11y';
import { newEmail, waitForEmailLink } from './support/api';
import { addTransaction, ar, expectHome, openPage, openSettings } from './support/ui';

test('a new user signs up, verifies their email, picks categories, records and edits a transaction, exports it, pays a bill, repays a debt, sets a budget, and saves for a goal', async ({
  page,
}) => {
  const email = newEmail();

  await page.goto('/signup');
  await page.getByLabel('Username').fill('Test User');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('correct-horse-1');
  await page.getByLabel('Confirm Password').fill('correct-horse-1');
  await page.getByRole('button', { name: 'Create Account' }).click();

  await expect(page.getByText('Verify your email')).toBeVisible();

  await page.goto(await waitForEmailLink(email, 'Verify your Compta email'));
  await expect(page.getByText('Email verified')).toBeVisible();
  await page.getByRole('button', { name: 'Continue to Compta' }).click();

  // every new user comes with a default "Personal" account
  await expectHome(page);
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await openSettings(page, 'Categories');
  await page.getByRole('button', { name: 'Add the Personal set' }).click();
  await expect(page.getByRole('list', { name: 'Expenses' })).toContainText('Food');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await addTransaction(page, { amount: 1500, description: 'Lunch', category: 'Food' });
  await openPage(page, 'Transactions');
  const lunch = page.getByRole('row', { name: /Lunch/ });
  await expect(lunch).toContainText('Food');
  await expect(lunch).toContainText(ar(1500));

  await page.getByRole('button', { name: 'Edit Lunch' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit transaction' });
  await dialog.getByLabel('Amount').fill('1800');
  await expect(dialog.locator('input[type=date]')).not.toHaveValue('');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toBeHidden();
  await expect(lunch).toContainText(ar(1800));
  // saved by the API, not only on screen
  await page.reload();
  await expect(lunch).toContainText(ar(1800));

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all' }).click();
  const download = await downloading;

  expect(download.suggestedFilename()).toMatch(/^compta-\d{4}-\d{2}-\d{2}\.xlsx$/);
  // an xlsx file is a zip archive, which starts with "PK"
  const file = await readFile(await download.path());
  expect(file.subarray(0, 2).toString()).toBe('PK');

  // the search opens the day of its result
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('combobox', { name: 'Search transactions' }).fill('lun');
  await page.getByRole('option', { name: /Lunch/ }).click();
  const day = page.getByRole('dialog');
  await expect(day.getByRole('region', { name: 'Recorded' })).toContainText('Lunch');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await day.getByRole('button', { name: 'Close' }).click();
  await expect(day).toBeHidden();

  await openPage(page, 'Bills');
  await page.getByRole('button', { name: 'Add bill' }).click();
  const billDialog = page.getByRole('dialog', { name: 'Add bill' });
  await billDialog.getByLabel('Name').fill('Internet');
  await billDialog.getByLabel('Amount (Ar)').fill('95000');
  await billDialog.getByLabel('The amount changes each time').check();
  await billDialog.getByLabel('Category').click();
  await page.getByRole('option', { name: 'Phone and internet' }).click();
  await billDialog.getByRole('button', { name: 'Add bill' }).click();
  await expect(billDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'This week' })).toContainText('Internet');
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await page.getByRole('button', { name: '12 months' }).click();
  await expect(page.getByRole('list', { name: '12 months' }).getByRole('listitem')).toHaveCount(12);
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  // it can be paid from the home page too
  await openPage(page, 'Home');
  await page
    .getByRole('button', { name: /Pay Internet/ })
    .first()
    .click();
  const payDialog = page.getByRole('dialog', { name: 'Pay Internet' });
  await payDialog.getByLabel('Real amount (Ar)').fill('97000');
  await payDialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(payDialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Internet/ })).toContainText(ar(97000));

  await openPage(page, 'Bills');
  await page.getByRole('button', { name: 'Add debt' }).click();
  const debtDialog = page.getByRole('dialog', { name: 'Add debt' });
  await debtDialog.getByRole('button', { name: 'You borrowed' }).click();
  await debtDialog.getByLabel('Amount (Ar)').fill('50000');
  await debtDialog.getByLabel('Person or bank').fill('Rakoto');
  await debtDialog.getByRole('button', { name: 'Add debt' }).click();
  await expect(debtDialog).toBeHidden();
  await page.getByRole('button', { name: 'Repay Rakoto' }).click();
  const repayDialog = page.getByRole('dialog', { name: 'Repayment: Rakoto' });
  await repayDialog.getByLabel('Amount paid (Ar)').fill('22000');
  await repayDialog.getByLabel('Including interest (Ar, optional)').fill('2000');
  await repayDialog.getByRole('button', { name: 'Record repayment' }).click();
  await expect(repayDialog).toBeHidden();
  await expect(page.getByRole('region', { name: 'Debts' })).toContainText(ar(30000));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await openPage(page, 'Transactions');
  await expect(page.getByRole('row', { name: /Rakoto.*Debt/ }).first()).toBeVisible();

  await openPage(page, 'Budget');
  await page.getByRole('button', { name: 'Create my budget' }).click();
  const budgetForm = page.getByRole('form', { name: 'Create my budget' });
  await budgetForm.getByLabel('Expected income (Ar)').fill('5000');
  await budgetForm.getByLabel('Food (Ar)').fill('1000');
  // what was typed is not lost by going back
  await page.goBack();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(page).toHaveURL(/\/budget\/edit/);
  await budgetForm.getByRole('button', { name: 'Save changes' }).click();
  await expect(budgetForm).toBeHidden();
  await expect(page.getByRole('row', { name: /Food/ })).toContainText(ar(800));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await addTransaction(page, { type: 'income', amount: 200000, description: 'Salary' });

  await page.getByRole('button', { name: 'Add goal' }).click();
  const goalDialog = page.getByRole('dialog', { name: 'Add goal' });
  await goalDialog.getByLabel('Goal name').fill('Laptop');
  await goalDialog.getByLabel('Amount to reach (Ar)').fill('100000');
  await goalDialog.getByRole('button', { name: 'Add goal' }).click();
  await expect(goalDialog).toBeHidden();
  await page.getByRole('button', { name: 'Add or take back: Laptop' }).click();
  const moveDialog = page.getByRole('dialog', { name: 'Laptop' });
  await moveDialog.getByLabel('Amount (Ar)').fill('25000');
  await moveDialog.getByRole('button', { name: 'Add money' }).click();
  await expect(moveDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'Savings goals' })).toContainText(ar(25000));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
  await page.getByRole('button', { name: 'More for Laptop' }).click();
  await page.getByRole('menuitem', { name: 'Finish goal' }).click();
  const finishDialog = page.getByRole('dialog', { name: 'Finish Laptop' });
  await finishDialog.getByRole('button', { name: 'Finish goal' }).click();
  await expect(finishDialog).toBeHidden();
  await expect(page.getByRole('list', { name: 'Finished' })).toContainText('Laptop');

  await openPage(page, 'Home');
  await expect(page.getByRole('row', { name: /Laptop/ })).toContainText(ar(25000));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });

  await openPage(page, 'Reports');
  await page.getByRole('button', { name: 'Year', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Money in and out' })).toBeVisible();
  await expect(page.getByRole('row', { name: /^Food/ })).toContainText(ar(1800));
  await expectNoA11yViolations(page, { exclude: KNOWN_ISSUES });
});
