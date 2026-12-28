import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mockDashboardApi, apiUrl } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type {
  AllCategoriesResponse,
  AllProjectsResponse,
  AllScheduledPaymentsResponse,
  BudgetSuggestionsResponse,
  MonthExpensesResponse,
  SaveBudgetBody,
} from '@compta/contracts';
import type { BudgetPlan } from '@/features/budget/budget.hooks';

const categories: AllCategoriesResponse = [
  { id: 'c1', name: 'Food', type: 'expense', isArchived: false },
  { id: 'c2', name: 'Fuel', type: 'expense', isArchived: false },
  { id: 'c3', name: 'Health', type: 'expense', isArchived: false },
  { id: 'c4', name: 'Old bills', type: 'expense', isArchived: true },
  { id: 'c5', name: 'Salary', type: 'income', isArchived: false },
];
const expenses: MonthExpensesResponse = [
  { id: 'e5', categoryId: 'c4', description: 'Water', amount: 5_000, date: '2025-06-14' },
  { id: 'e4', categoryId: null, description: 'Fee', amount: 2_000, date: '2025-06-12' },
  { id: 'e3', categoryId: 'c2', description: 'Diesel', amount: 120_000, date: '2025-06-10' },
  { id: 'e2', categoryId: 'c1', description: 'Market', amount: 40_000, date: '2025-06-10' },
  { id: 'e1', categoryId: 'c1', description: 'Rice', amount: 60_000, date: '2025-06-02' },
  { id: 'e0', categoryId: 'c1', description: 'Rice', amount: 30_000, date: '2025-05-20' },
];

const june: BudgetPlan = {
  month: '2025-06',
  income: 1_000_000,
  amounts: [
    { categoryId: 'c1', amount: 300_000 },
    { categoryId: 'c2', amount: 100_000 },
  ],
};
const savings: AllProjectsResponse[number] = {
  id: 'j1',
  name: 'Savings',
  kind: 'monthly',
  amount: 100_000,
  targetDate: null,
  finishedOn: null,
  moves: [
    { id: 'm2', amount: 50_000, date: '2025-06-03' },
    { id: 'm1', amount: 20_000, date: '2025-05-03' },
  ],
};

const payment: AllScheduledPaymentsResponse[number] = {
  id: 's1',
  name: 'Canteen',
  amount: 50_000,
  isApproximate: false,
  repeat: 'monthly',
  dueDate: '2025-06-20',
  dueDay: 20,
  categoryId: 'c1',
  activityId: null,
};

async function renderBudget({
  plans = [june],
  listed = categories,
  projects = [],
  payments = [],
  suggestions = { income: null, amounts: [] },
}: {
  plans?: BudgetPlan[];
  listed?: AllCategoriesResponse;
  projects?: AllProjectsResponse;
  payments?: AllScheduledPaymentsResponse;
  suggestions?: BudgetSuggestionsResponse;
} = {}) {
  const store = { plans, categories: listed, saved: [] as (SaveBudgetBody & { month: string })[] };
  mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
  const monthOf = (request: Request) => new URL(request.url).searchParams.get('month')!;
  server.use(
    http.get(apiUrl('/categories'), () => HttpResponse.json(store.categories)),
    http.post(apiUrl('/categories'), async ({ request }) => {
      const { name } = (await request.json()) as { name: string };
      const category = { id: `new-${name}`, name, type: 'expense' as const, isArchived: false };
      store.categories = [...store.categories, category];
      return HttpResponse.json(category, { status: 201 });
    }),
    http.get(apiUrl('/projects'), () => HttpResponse.json(projects)),
    http.get(apiUrl('/scheduled-payments'), () => HttpResponse.json(payments)),
    http.get(apiUrl('/budgets'), ({ request }) => {
      const month = monthOf(request);
      const plan = store.plans.filter((saved) => saved.month <= month).at(-1);
      return HttpResponse.json({ plan: plan ?? null });
    }),
    http.put(apiUrl('/budgets/:month'), async ({ request, params }) => {
      const plan = { month: String(params.month), ...((await request.json()) as SaveBudgetBody) };
      store.saved.push(plan);
      store.plans = [...store.plans.filter(({ month }) => month !== plan.month), plan];
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl('/budgets/suggestions'), () => HttpResponse.json(suggestions)),
    http.get(apiUrl('/budgets/expenses'), ({ request }) =>
      HttpResponse.json(expenses.filter(({ date }) => date.startsWith(monthOf(request)))),
    ),
  );
  await renderApp('/budget');
  await screen.findByRole('list', { name: 'Not planned' });
  return { store, user: userEvent.setup() };
}

const openForm = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole('button', { name }));
  return within(await screen.findByRole('dialog', { name }));
};
const figure = (label: string) =>
  plain(screen.getByText(label, { selector: 'dt' }).nextElementSibling);

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const listed = (name: string) =>
  within(screen.getByRole('list', { name })).getAllByRole('listitem').map(plain);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Budget page', () => {
  it('compares spending with the plan, and lists the rest apart', async () => {
    await renderBudget();

    expect(listed('Planned')).toEqual([
      'Food200 000 Ar left100 000 Ar of 300 000 Ar',
      'Fuel20 000 Ar over120 000 Ar of 100 000 Ar',
    ]);
    expect(listed('Not planned')).toEqual(['Old bills5 000 Ar', 'Uncategorized2 000 Ar']);
    // 400 000 - 220 000, over the 16 days left
    const summary = screen.getByText('Left to spend').parentElement;
    expect(plain(summary)).toBe(
      'Left to spend180 000 Arof 400 000 Ar · about 11 250 Ar a day until the end of the month',
    );
    const bar = screen.getByRole('progressbar', { name: 'Spent on Fuel' });
    expect(bar).toHaveAttribute('aria-valuenow', '100000');
  });

  it('shows another month against its plan, without a daily amount', async () => {
    const { user } = await renderBudget({ plans: [{ ...june, month: '2025-05' }] });
    expect(screen.getByText('Same budget as May 2025.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await waitFor(() =>
      expect(listed('Planned')[0]).toBe('Food270 000 Ar left30 000 Ar of 300 000 Ar'),
    );
    expect(screen.getAllByText('May 2025')).toHaveLength(2);
    expect(plain(screen.getByText('Left to spend').parentElement)).toBe(
      'Left to spend370 000 Arof 400 000 Ar',
    );
  });

  it('opens the expenses of a category', async () => {
    const { user } = await renderBudget();

    await user.click(screen.getByRole('button', { name: 'Food' }));

    const sheet = within(await screen.findByRole('dialog', { name: 'Food' }));
    expect(sheet.getAllByRole('listitem').map(plain)).toEqual([
      'MarketJun 10 · Food40 000 Ar',
      'RiceJun 2 · Food60 000 Ar',
    ]);
  });

  it('shows the expenses of the day picked in the calendar, also in another month', async () => {
    const { user } = await renderBudget();

    await user.click(screen.getByRole('button', { name: /June 10, 2025/ }));
    expect(listed('Tuesday, June 10')).toEqual([
      'DieselJun 10 · Fuel120 000 Ar',
      'MarketJun 10 · Food40 000 Ar',
    ]);

    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(listed('Planned')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: /July 1, 2025/ }));
    expect(await screen.findByText('No expenses that day.')).toBeInTheDocument();
    // in the calendar and above the list
    expect(screen.getAllByText('July 2025')).toHaveLength(2);
  });

  it('warns from 80% of an amount', async () => {
    await renderBudget({
      plans: [{ ...june, amounts: [{ categoryId: 'c1', amount: 125_000 }] }],
    });

    expect(listed('Planned')).toEqual([
      'Food25 000 Ar left, almost reached100 000 Ar of 125 000 Ar',
    ]);
  });

  it('counts monthly projects in the plan, and what was really set aside in past months', async () => {
    const target = { ...savings, id: 'j2', name: 'Laptop', kind: 'target' as const };
    const { user } = await renderBudget({
      plans: [{ ...june, month: '2025-05' }],
      projects: [savings, target],
    });

    expect(figure('Expected income')).toBe('1 000 000 Ar');
    expect(figure('Planned')).toBe('500 000 Ar');
    expect(figure('Left to assign')).toBe('500 000 Ar');
    const bar = screen.getByRole('progressbar', { name: 'Set aside for monthly projects' });
    expect(bar).toHaveAttribute('aria-valuenow', '50000');
    expect(bar).toHaveAttribute('aria-valuemax', '100000');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(figure('Planned')).toBe('420 000 Ar'));
  });

  it('says when more is planned than the income', async () => {
    await renderBudget({ plans: [{ ...june, income: 350_000 }] });
    expect(figure('Planned beyond the income')).toBe('50 000 Ar');
  });

  it('creates a budget from the last months, and follows what is left to assign', async () => {
    const { store, user } = await renderBudget({
      plans: [],
      projects: [savings],
      suggestions: { income: 800_000, amounts: [{ categoryId: 'c1', amount: 250_000 }] },
    });
    expect(screen.getByText('No budget for this month')).toBeInTheDocument();

    const dialog = await openForm(user, 'Create my budget');
    await user.click(await dialog.findByRole('button', { name: /Fill the empty amounts/ }));
    expect(dialog.getByLabelText('Expected income (Ar)')).toHaveValue(800_000);
    expect(dialog.getByLabelText('Food (Ar)')).toHaveValue(250_000);
    expect(dialog.queryByLabelText('Old bills (Ar)')).toBeNull();
    await user.type(dialog.getByLabelText('Fuel (Ar)'), '50000');
    expect(plain(dialog.getByRole('status'))).toBe('Left to assign 400 000 Ar');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(store.saved).toEqual([
      {
        month: '2025-06',
        income: 800_000,
        amounts: [
          { categoryId: 'c1', amount: 250_000 },
          { categoryId: 'c2', amount: 50_000 },
        ],
      },
    ]);
    await waitFor(() => expect(listed('Planned')).toHaveLength(2));
  });

  it('edits a reused plan as the plan of the month shown', async () => {
    const { store, user } = await renderBudget({ plans: [{ ...june, month: '2025-05' }] });

    const dialog = await openForm(user, 'Edit budget');
    await user.clear(dialog.getByLabelText('Fuel (Ar)'));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(store.saved).toEqual([{ ...june, amounts: [june.amounts[0]] }]);
  });

  it('shows what is still to pay in the month', async () => {
    const { user } = await renderBudget({
      payments: [
        payment,
        // late, so it still counts
        { ...payment, id: 's2', repeat: 'once', dueDate: '2025-05-30', amount: 10_000 },
        { ...payment, id: 's3', categoryId: 'c3', amount: 7_000 },
      ],
    });

    expect(listed('Planned')[0]).toBe(
      'Food200 000 Ar left100 000 Ar of 300 000 Ar60 000 Ar still to pay',
    );
    expect(listed('Not planned')).toContain('Health0 Ar7 000 Ar still to pay');
    // (400 000 - 220 000 spent - 60 000 to pay) / 16 days
    expect(screen.getByText(/about 7.500 Ar a day/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(screen.queryByText(/still to pay/)).toBeNull());

    // what is late only counts in the current month
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    await waitFor(() =>
      expect(listed('Planned')[0]).toBe(
        'Food300 000 Ar left0 Ar of 300 000 Ar50 000 Ar still to pay',
      ),
    );
  });

  it('warns when what is left does not cover what is still to pay', async () => {
    await renderBudget({ payments: [{ ...payment, amount: 250_000 }] });

    expect(listed('Planned')[0]).toContain('250 000 Ar still to pay, more than what is left');
  });

  it('fills an amount with what is spent and still to pay', async () => {
    const { user } = await renderBudget({ payments: [payment] });

    const dialog = await openForm(user, 'Edit budget');
    await user.click(dialog.getByRole('button', { name: /^Food: Use 150\s000\sAr/ }));

    expect(dialog.getByLabelText('Food (Ar)')).toHaveValue(150_000);
    expect(dialog.queryByRole('button', { name: /^Fuel: Use/ })).toBeNull();
  });

  it('needs an income', async () => {
    const { store, user } = await renderBudget({ plans: [] });

    const dialog = await openForm(user, 'Create my budget');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    expect(dialog.getByLabelText('Expected income (Ar)')).toBeInvalid();
    expect(store.saved).toEqual([]);
  });

  it('adds a first category without leaving the form or losing what was typed', async () => {
    const { store, user } = await renderBudget({ plans: [], listed: [] });

    const dialog = await openForm(user, 'Create my budget');
    expect(dialog.getByRole('list', { name: 'Starter sets' })).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Expected income (Ar)'), '1000');
    await user.type(dialog.getByLabelText('New expense category'), 'Food{Enter}');

    await user.type(await dialog.findByLabelText('Food (Ar)'), '400');
    expect(dialog.getByLabelText('Expected income (Ar)')).toHaveValue(1000);
    expect(store.saved).toEqual([]);
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(store.saved).toEqual([
      { month: '2025-06', income: 1000, amounts: [{ categoryId: 'new-Food', amount: 400 }] },
    ]);
  });
});
