import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { ApiError, errorMessage, getFieldErrors } from '@/lib/api-error';
import { formatDay } from '@/lib/dates';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { periodLabel } from '@/features/transaction/transaction.utils';
import { apiError, apiUrl, mockAppApi, verifiedUser, mockSession } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

// Before the imports above run: date formatters read the language once, when their module loads.
vi.hoisted(() => localStorage.setItem('PARAGLIDE_LOCALE', 'fr'));
afterAll(() => localStorage.clear());

// French output uses non-breaking spaces; compare with plain ones.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('French', () => {
  it('formats dates in French, capitalised as headings', () => {
    expect(periodLabel('month', new Date(2025, 5, 15))).toBe('Juin 2025');
    expect(formatDay('2024-01-01')).toBe('lundi 1 janvier 2024');
  });

  it('formats amounts as in French', () => {
    expect(plain(formatCurrency(-1_234_567))).toBe('−1 234 567 Ar');
  });

  it('follows French plural rules, where zero is singular', () => {
    expect(m.search_count({ count: 0 })).toBe('0 résultat');
    expect(m.search_count({ count: 1 })).toBe('1 résultat');
    expect(plain(m.search_count({ count: 1500 }))).toBe('1 500 résultats');
  });

  it('translates API errors from their code', () => {
    expect(errorMessage(new ApiError(409, 'LAST_ACCOUNT', 'Cannot delete your only account'))).toBe(
      'Vous ne pouvez pas supprimer votre seul compte',
    );
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe('Une erreur est survenue');
  });

  it('translates validation errors from the failed rule', () => {
    const error = new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', [
      {
        instancePath: '/password',
        params: { errors: [{ keyword: 'minLength' }] },
        message: 'Password must be at least 8 characters',
      },
    ]);
    const message = 'Le mot de passe doit contenir au moins 8 caractères';

    expect(getFieldErrors(error, 'password')).toEqual([{ message }]);
    expect(errorMessage(error)).toBe(message);
  });

  it('shows the login page and its errors in French', async () => {
    mockSession(null);
    server.use(
      http.post(apiUrl('/auth/login'), () =>
        apiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
      ),
    );
    const user = userEvent.setup();
    await renderApp('/login');

    await user.type(screen.getByLabelText('E-mail'), 'jane@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByText('E-mail ou mot de passe incorrect')).toBeInTheDocument();
  });

  it('keeps the link inside a translated sentence working', async () => {
    server.use(
      http.post(apiUrl('/auth/forgot-password'), () => new HttpResponse(null, { status: 204 })),
    );
    const user = userEvent.setup();
    await renderApp('/forgot-password');
    await user.type(screen.getByLabelText('E-mail'), 'jane@example.com');
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }));

    expect(await screen.findByText('jane@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'essayez une autre adresse' }));

    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument();
  });

  it('shows the home page and calendar in French, with the language in the menu', async () => {
    mockAppApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    await renderApp('/');

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      /^Sur vos comptes 0 Ar$/,
    );
    expect(
      within(screen.getByRole('grid')).getAllByRole('columnheader', { hidden: true })[0],
    ).toHaveTextContent(/^l/i);

    await userEvent.setup().click(screen.getByRole('button', { name: verifiedUser.username }));
    expect(await screen.findByRole('menuitemradio', { name: 'Français' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});
