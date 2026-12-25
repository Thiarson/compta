import { expect, test } from '@playwright/test';

import { logIn } from './support/ui';

test('switches to French, remembers it, and translates errors from the real API', async ({
  page,
}) => {
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.getByRole('button', { name: 'Français' }).click();
  await expect(page.getByRole('heading', { name: 'Connectez-vous à votre compte' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

  await page.reload();
  await page.getByLabel('E-mail').fill('nobody@example.test');
  await page.getByLabel('Mot de passe', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Le mot de passe doit contenir au moins 8 caractères')).toBeVisible();

  await page.getByLabel('Mot de passe', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('E-mail ou mot de passe incorrect')).toBeVisible();

  await page.getByRole('button', { name: 'English' }).click();
  await logIn(page, { email: 'nobody@example.test', password: 'wrong-password' });
  await expect(page.getByText('Invalid email or password')).toBeVisible();
});

test.describe('with a French browser', () => {
  test.use({ locale: 'fr-FR' });

  test('starts in French', async ({ page }) => {
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: 'Connectez-vous à votre compte' }),
    ).toBeVisible();
  });
});
