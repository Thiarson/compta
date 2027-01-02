import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { apiUrl, mockAppApi } from './handlers';
import { renderApp } from './render';
import { server } from './server';

import type {
  AddTransactionBody,
  AddTransferBody,
  AllActivitiesResponse,
  AllTransactionResponse,
} from '@compta/contracts';

export const accounts = [
  { id: 'a1', name: 'Cash', openingBalance: null },
  { id: 'a2', name: 'Bank', openingBalance: null },
];

export const categories = [
  { id: 'c1', name: 'Food', type: 'expense' as const, isArchived: false },
  { id: 'c2', name: 'Salary bonus', type: 'income' as const, isArchived: false },
  { id: 'c3', name: 'Old bills', type: 'expense' as const, isArchived: true },
];

export const activities = [
  { id: 'v1', parentId: null, name: 'Garden', isArchived: false },
  { id: 'v2', parentId: 'v1', name: 'Orchard', isArchived: false },
  { id: 'v3', parentId: null, name: 'Old shed', isArchived: true },
];

export const tx = (
  id: string,
  accountId: string,
  type: 'income' | 'expense',
  amount: number,
  description: string,
  date: string,
): AllTransactionResponse[number] => ({
  id,
  accountId,
  activityId: null,
  type,
  lines: [{ categoryId: null, amount, description: null }],
  amount,
  description,
  date,
  createdAt: '2025-06-01T00:00:00.000Z',
});

export const inCategory = (
  transaction: AllTransactionResponse[number],
  categoryId: string,
): AllTransactionResponse[number] => ({
  ...transaction,
  lines: [{ categoryId, amount: transaction.amount, description: null }],
});

export const transfer = (
  id: string,
  accountId: string,
  toAccountId: string,
  amount: number,
): AllTransactionResponse[number] => ({
  ...tx(id, accountId, 'expense', amount, 'Transfer', '2025-06-15'),
  type: 'transfer',
  lines: [],
  toAccountId,
});

export const transactions = [
  tx('t1', 'a1', 'income', 10000, 'Salary', '2025-06-15'),
  tx('t2', 'a1', 'expense', 2500, 'Groceries', '2025-06-15'),
  tx('t3', 'a1', 'expense', 1000, 'Bus', '2025-06-10'),
  tx('t4', 'a2', 'income', 99999, 'Other account', '2025-06-15'),
];

const totalOf = ({ lines }: AddTransactionBody) =>
  lines.reduce((total, { amount }) => total + amount, 0);

function mockTransactionStore(initial: AllTransactionResponse) {
  const store = {
    list: initial,
    posted: [] as unknown[],
    put: [] as unknown[],
    deleted: [] as string[],
  };
  server.use(
    http.get(apiUrl('/transactions'), () => HttpResponse.json(store.list)),
    http.post(apiUrl('/transactions'), async ({ request }) => {
      const body = (await request.json()) as AddTransactionBody;
      store.posted.push(body);
      const created = {
        ...body,
        amount: totalOf(body),
        id: 't-new',
        createdAt: '2025-06-15T00:00:00.000Z',
      };
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/transactions/:id'), async ({ params, request }) => {
      const body = (await request.json()) as AddTransactionBody;
      store.put.push({ id: params.id, body });
      const before = store.list.find(({ id }) => id === params.id)!;
      const updated = { ...before, ...body, amount: totalOf(body) };
      store.list = store.list.map((item) => (item.id === params.id ? updated : item));
      return HttpResponse.json(updated);
    }),
    http.post(apiUrl('/transactions/transfers'), async ({ request }) => {
      const body = (await request.json()) as AddTransferBody;
      store.posted.push(body);
      const created = transfer('t-new', body.accountId, body.toAccountId, body.amount);
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/transactions/transfers/:id'), async ({ params, request }) => {
      const body = (await request.json()) as AddTransferBody;
      store.put.push({ id: params.id, body });
      const updated = { ...store.list.find(({ id }) => id === params.id)!, ...body };
      store.list = store.list.map((item) => (item.id === params.id ? updated : item));
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl('/transactions/:id'), ({ params }) => {
      store.deleted.push(params.id as string);
      store.list = store.list.filter((transaction) => transaction.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return store;
}

// Two accounts, whose transactions can be added, changed and deleted.
export async function renderWithTransactions(
  path: string,
  {
    initial = transactions,
    activities = [],
  }: { initial?: AllTransactionResponse; activities?: AllActivitiesResponse } = {},
) {
  mockAppApi({ accounts, categories, activities });
  const store = mockTransactionStore(initial);
  const app = await renderApp(path);
  return { ...app, store, user: userEvent.setup() };
}

export type User = ReturnType<typeof userEvent.setup>;

export async function openAddPanel(user: User) {
  await user.click(screen.getByRole('button', { name: 'Add transaction' }));
  return within(await screen.findByRole('dialog', { name: 'Add transaction' }));
}
