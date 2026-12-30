import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mockAppApi, apiUrl } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { groupDigits } from '@/lib/utils';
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
  mockAppApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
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
  const { router } = await renderApp('/budget');
  await screen.findByRole('list', { name: 'Not planned' });
  return { store, router, user: userEvent.setup() };
}

const openForm = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  await user.click(screen.getByRole('button', { name }));
  return within(await screen.findByRole('form', { name }));
};
const figure = (label: string) =>
  plain(screen.getByText(label, { selector: 'dt' }).nextElementSibling);

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const unplanned = () =>
  within(screen.getByRole('list', { name: 'Not planned' }))
    .getAllByRole('listitem')
    .map(plain);
const planned = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map(plain));
const headline = () => plain(screen.getByText(/left to spend|over budget/));
// the calendar has its own arrows
const inPage = () => within(screen.getByRole('main'));
const previousMonth = () => inPage().getByRole('button', { name: 'Previous month' });
const nextMonth = () => inPage().getByRole('button', { name: 'Next month' });
const formClosed = () => waitFor(() => expect(screen.queryByRole('form')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Budget page', () => {
  it('compares spending with the plan, and lists the rest apart', async () => {
    await renderBudget();

    expect(planned()).toEqual([
      ['Food', '100 000 Ar spent of 300 000 Ar', '200 000 Ar'],
      ['Fuel', '120 000 Ar spent of 100 000 Ar', '20 000 Ar over'],
    ]);
    expect(unplanned()).toEqual(['Old bills5 000 Ar', 'Uncategorized2 000 Ar']);
    // 400 000 - 220 000, over the 16 days left and rounded down to the hundred
    expect(headline()).toBe('180 000 Ar left to spend');
    expect(plain(screen.getByText(/a day/).parentElement)).toContain(
      'That is about 11 200 Ar a day until 30 June.',
    );
  });

  it('shows another month against its plan, without a daily amount', async () => {
    const { user } = await renderBudget({ plans: [{ ...june, month: '2025-05' }] });
    expect(screen.getByText('Same budget as May 2025.')).toBeInTheDocument();

    await user.click(previousMonth());

    await waitFor(() =>
      expect(planned()[0]).toEqual(['Food', '30 000 Ar spent of 300 000 Ar', '270 000 Ar']),
    );
    expect(headline()).toBe('370 000 Ar left to spend');
    expect(screen.queryByText(/a day/)).toBeNull();
    expect(screen.queryByText(/Same budget as/)).toBeNull();
  });

  it('opens the expenses of a category in the month shown', async () => {
    const { user, router } = await renderBudget();

    await user.click(screen.getByRole('link', { name: 'Uncategorized' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/transactions'));
    expect(router.state.location.search).toEqual({
      month: '2025-06',
      type: 'expense',
      category: 'none',
    });
  });

  it('warns from 80% of an amount', async () => {
    await renderBudget({
      plans: [{ ...june, amounts: [{ categoryId: 'c1', amount: 125_000 }] }],
    });

    expect(planned()).toEqual([['Food', '100 000 Ar spent of 125 000 Ar', '25 000 Ar left']]);
  });

  it('counts monthly goals in the plan, and what was really set aside in past months', async () => {
    const target = { ...savings, id: 'j2', name: 'Laptop', kind: 'target' as const };
    const { user } = await renderBudget({
      plans: [{ ...june, month: '2025-05' }],
      projects: [savings, target],
    });

    expect(figure('Expected income')).toBe('1 000 000 Ar');
    expect(figure('Planned spending')).toBe('400 000 Ar');
    expect(figure('Monthly saving')).toBe('100 000 Ar');
    expect(figure('Left to assign')).toBe('500 000 Ar');

    await user.click(previousMonth());
    await waitFor(() => expect(figure('Monthly saving')).toBe('20 000 Ar'));
    expect(figure('Left to assign')).toBe('580 000 Ar');
  });

  it('says when more is planned than the income', async () => {
    await renderBudget({ plans: [{ ...june, income: 350_000 }] });
    expect(figure('Left to assign')).toBe('−50 000 Ar');
  });

  it('creates a budget from the last months, and follows what is left to assign', async () => {
    const { store, user } = await renderBudget({
      plans: [],
      projects: [savings],
      suggestions: { income: 800_000, amounts: [{ categoryId: 'c1', amount: 250_000 }] },
    });
    expect(screen.getByText('No budget for this month')).toBeInTheDocument();

    const form = await openForm(user, 'Create my budget');
    await user.click(await form.findByRole('button', { name: /Fill the empty amounts/ }));
    expect(form.getByLabelText('Expected income (Ar)')).toHaveValue(groupDigits('800000'));
    expect(form.getByLabelText('Food (Ar)')).toHaveValue(groupDigits('250000'));
    expect(form.queryByLabelText('Old bills (Ar)')).toBeNull();
    await user.type(form.getByLabelText('Fuel (Ar)'), '50000');
    expect(plain(form.getByRole('status'))).toBe('Left to assign 400 000 Ar');
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    await formClosed();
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
    await waitFor(() => expect(planned()).toHaveLength(2));
  });

  it('edits a reused plan as the plan of the month shown', async () => {
    const { store, user } = await renderBudget({ plans: [{ ...june, month: '2025-05' }] });

    const form = await openForm(user, 'Edit budget');
    await user.clear(form.getByLabelText('Fuel (Ar)'));
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    await formClosed();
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

    expect(planned()[0]).toEqual([
      'Food',
      '100 000 Ar spent of 300 000 Ar',
      '200 000 Ar60 000 Ar still to pay',
    ]);
    expect(unplanned()).toContain('Health0 Ar7 000 Ar still to pay');
    // (400 000 - 220 000 spent - 60 000 to pay) / 16 days
    expect(plain(screen.getByText(/a day/).parentElement)).toContain(
      '60 000 Ar of it is for bills still to pay. That leaves about 7 500 Ar a day until 30 June.',
    );

    await user.click(previousMonth());
    await waitFor(() => expect(screen.queryByText(/still to pay/)).toBeNull());

    // what is late only counts in the current month
    await user.click(nextMonth());
    await user.click(nextMonth());
    await waitFor(() =>
      expect(planned()[0]).toEqual([
        'Food',
        '0 Ar spent of 300 000 Ar',
        '300 000 Ar50 000 Ar still to pay',
      ]),
    );
  });

  it('gives no daily amount when what is left does not cover what is still to pay', async () => {
    await renderBudget({ payments: [{ ...payment, amount: 250_000 }] });

    expect(planned()[0][2]).toBe('200 000 Ar250 000 Ar still to pay');
    expect(screen.queryByText(/a day/)).toBeNull();
  });

  it('fills an amount with what is spent and still to pay', async () => {
    const { user } = await renderBudget({ payments: [payment] });

    const form = await openForm(user, 'Edit budget');
    await user.click(form.getByRole('button', { name: /^Food: Use 150\s000\sAr/ }));

    expect(form.getByLabelText('Food (Ar)')).toHaveValue(groupDigits('150000'));
    expect(form.queryByRole('button', { name: /^Fuel: Use/ })).toBeNull();
  });

  it('comes back to the month it was opened from, asking first about changes', async () => {
    const { store, user, router } = await renderBudget({ plans: [{ ...june, month: '2025-05' }] });
    await user.click(previousMonth());
    await waitFor(() => expect(router.state.location.search).toEqual({ month: '2025-05' }));

    const unchanged = await openForm(user, 'Edit budget');
    expect(plain(unchanged.getByText(/spent/))).toBe('30 000 Ar spent');
    await user.click(unchanged.getByRole('button', { name: 'Cancel' }));
    await formClosed();
    expect(router.state.location).toMatchObject({
      pathname: '/budget',
      search: { month: '2025-05' },
    });

    const form = await openForm(user, 'Edit budget');
    await user.type(form.getByLabelText('Food (Ar)'), '5');
    await user.click(form.getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(router.state.location.pathname).toBe('/budget/edit');

    // a link asks too, then goes where it was going
    await user.click(screen.getByRole('link', { name: 'Reports' }));
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/reports'));
    expect(store.saved).toEqual([]);
  });

  it('needs an income', async () => {
    const { store, user } = await renderBudget({ plans: [] });

    const form = await openForm(user, 'Create my budget');
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    expect(form.getByLabelText('Expected income (Ar)')).toBeInvalid();
    expect(store.saved).toEqual([]);
  });

  it('adds a first category without leaving the form or losing what was typed', async () => {
    const { store, user } = await renderBudget({ plans: [], listed: [] });

    const form = await openForm(user, 'Create my budget');
    expect(form.getByRole('list', { name: 'Starter sets' })).toBeInTheDocument();
    await user.type(form.getByLabelText('Expected income (Ar)'), '1000');
    await user.type(form.getByLabelText('New expense category'), 'Food{Enter}');

    await user.type(await form.findByLabelText('Food (Ar)'), '400');
    expect(form.getByLabelText('Expected income (Ar)')).toHaveValue(groupDigits('1000'));
    expect(store.saved).toEqual([]);
    await user.click(form.getByRole('button', { name: 'Save changes' }));

    await formClosed();
    expect(store.saved).toEqual([
      { month: '2025-06', income: 1000, amounts: [{ categoryId: 'new-Food', amount: 400 }] },
    ]);
  });
});
