import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { toIsoDate } from '@/lib/utils';
import { apiError, apiUrl, mockDashboardApi } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type { AllCategoriesResponse, CreateCategoryBody } from '@compta/contracts';

const categories: AllCategoriesResponse = [
  { id: 'c1', name: 'Rent', type: 'expense', isArchived: false },
  { id: 'c2', name: 'Food', type: 'expense', isArchived: false },
  { id: 'c3', name: 'Salary', type: 'income', isArchived: false },
  { id: 'c4', name: 'Old bills', type: 'expense', isArchived: true },
];

async function renderCategories(initial = categories) {
  const store = { list: initial, posted: [] as CreateCategoryBody[] };
  mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
  server.use(
    http.get(apiUrl('/categories'), () => HttpResponse.json(store.list)),
    http.post(apiUrl('/categories'), async ({ request }) => {
      const body = (await request.json()) as CreateCategoryBody;
      store.posted.push(body);
      const created = { ...body, id: `new-${store.posted.length}`, isArchived: false };
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/categories/:id'), async ({ params, request }) => {
      const { name } = (await request.json()) as { name: string };
      store.list = store.list.map((item) => (item.id === params.id ? { ...item, name } : item));
      return HttpResponse.json(store.list.find((item) => item.id === params.id));
    }),
    http.delete(apiUrl('/categories/:id'), ({ params }) => {
      store.list = store.list.map((item) =>
        item.id === params.id ? { ...item, isArchived: true } : item,
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { router } = await renderApp('/categories');
  await screen.findByText('Expense categories');
  return { store, router, user: userEvent.setup() };
}

const namesIn = (list: string) =>
  within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('Categories page', () => {
  it('lists active categories by type and name, and marks its link as current', async () => {
    await renderCategories();

    expect(namesIn('Expense categories')).toEqual(['Food', 'Rent']);
    expect(namesIn('Income categories')).toEqual(['Salary']);
    const navLink = (name: string) => screen.getByText(name, { selector: 'a span' }).closest('a');
    expect(navLink('Categories')).toHaveAttribute('data-active');
    expect(navLink('Dashboard')).not.toHaveAttribute('data-active');
  });

  it('adds a category of the chosen type', async () => {
    const { user, store } = await renderCategories();

    await user.click(screen.getByRole('button', { name: 'Add category' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add category' }));
    await user.type(dialog.getByLabelText('Category name'), '  Gifts ');
    await user.click(dialog.getByLabelText('Type'));
    await user.click(await screen.findByRole('option', { name: 'Income' }));
    await user.click(dialog.getByRole('button', { name: 'Add category' }));

    await dialogClosed();
    expect(store.posted).toEqual([{ name: 'Gifts', type: 'income' }]);
    expect(namesIn('Income categories')).toEqual(['Gifts', 'Salary']);
  });

  it('explains a name that is too short', async () => {
    const { user, store } = await renderCategories();

    await user.click(screen.getByRole('button', { name: 'Add category' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText('Category name'), 'a');
    await user.click(dialog.getByRole('button', { name: 'Add category' }));

    expect(await dialog.findByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(store.posted).toEqual([]);
  });

  it('renames a category, whose type cannot change', async () => {
    const { user } = await renderCategories();

    await user.click(screen.getByRole('button', { name: 'Edit Food' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit category' }));
    expect(dialog.queryByLabelText('Type')).toBeNull();
    await user.clear(dialog.getByLabelText('Category name'));
    await user.type(dialog.getByLabelText('Category name'), 'Groceries');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(namesIn('Expense categories')).toEqual(['Groceries', 'Rent']);
  });

  it('archives a category after confirmation', async () => {
    const { user } = await renderCategories();

    await user.click(screen.getByRole('button', { name: 'Archive Food' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Archive Food?' }));
    await user.click(dialog.getByRole('button', { name: 'Archive' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(namesIn('Expense categories')).toEqual(['Rent']);
  });

  it('keeps the dialog open and explains when archiving fails', async () => {
    const { user } = await renderCategories();
    server.use(
      http.delete(apiUrl('/categories/:id'), () =>
        apiError(404, 'CATEGORY_NOT_FOUND', 'Category not found'),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Archive Food' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Archive' }));

    expect(await dialog.findByText('Category not found')).toBeInTheDocument();
  });

  it('offers a retry when the categories fail to load', async () => {
    mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    server.use(http.get(apiUrl('/categories'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/categories');

    const retry = await screen.findByRole('button', { name: 'Try again' });
    server.use(http.get(apiUrl('/categories'), () => HttpResponse.json(categories)));
    await userEvent.setup().click(retry);

    expect(await screen.findByText('Food')).toBeInTheDocument();
  });
});

describe('Sidebar calendar', () => {
  it('opens the clicked day on the dashboard', async () => {
    const { user, router } = await renderCategories();
    const now = new Date();
    const month = now.toLocaleString('en', { month: 'long' });

    await user.click(
      screen.getByRole('button', { name: new RegExp(`${month} 1st, ${now.getFullYear()}`) }),
    );

    await waitFor(() => expect(router.state.location.pathname).toBe('/accounts/a1'));
    expect(router.state.location.search).toEqual({
      date: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
      period: 'day',
    });
    expect(await screen.findByRole('button', { name: 'Day', pressed: true })).toBeInTheDocument();
  });
});

describe('Starter sets', () => {
  const addPersonal = () => screen.queryByRole('button', { name: 'Add the Personal set' });

  it('adds only the categories that are missing, then hides the set', async () => {
    const { user, store } = await renderCategories();

    await user.click(addPersonal()!);

    await waitFor(() => expect(addPersonal()).toBeNull());
    expect(store.posted).toContainEqual({ name: 'Housing', type: 'expense' });
    expect(store.posted.map(({ name }) => name)).not.toContain('Food');
    expect(store.posted.map(({ name }) => name)).not.toContain('Salary');
    expect(namesIn('Expense categories')).toContain('Housing');
    expect(
      screen.getByRole('button', { name: 'Add the Transport business set' }),
    ).toBeInTheDocument();
  });

  it('keeps what was added before a failure, and offers the rest again', async () => {
    const { user, store } = await renderCategories([]);
    server.use(
      http.post(apiUrl('/categories'), () => {
        if (store.posted.length === 2) {
          return apiError(500, 'INTERNAL_SERVER_ERROR', 'Database down');
        }
      }),
    );

    await user.click(addPersonal()!);

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    await waitFor(() => expect(namesIn('Income categories')).toEqual(['Other income', 'Salary']));
    expect(namesIn('Starter sets')[0]).not.toContain('Salary');
    expect(namesIn('Starter sets')[0]).toContain('Food');
    expect(addPersonal()).toBeEnabled();
  });
});
