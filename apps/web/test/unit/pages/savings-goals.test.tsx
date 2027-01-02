import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, apiUrl, mockAppApi } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { groupDigits } from '@/lib/utils';
import { server } from '@test/helpers/server';

import type { AllProjectsResponse } from '@compta/contracts';

const savings: AllProjectsResponse[number] = {
  id: 'j1',
  name: 'Savings',
  kind: 'monthly',
  amount: 100_000,
  targetDate: null,
  finishedOn: null,
  moves: [
    { id: 'm1', amount: 100_000, date: '2025-04-05' },
    { id: 'm2', amount: 60_000, date: '2025-06-01' },
    { id: 'm3', amount: -20_000, date: '2025-06-10' },
  ],
};
const laptop: AllProjectsResponse[number] = {
  id: 'j2',
  name: 'Laptop',
  kind: 'target',
  amount: 900_000,
  targetDate: '2025-09-01',
  finishedOn: null,
  moves: [{ id: 'm4', amount: 300_000, date: '2025-05-01' }],
};
const late = { ...laptop, id: 'j3', name: 'Fence', targetDate: '2025-06-01' };
const reached = { ...late, id: 'j4', name: 'School', amount: 300_000 };
const finished = { ...laptop, id: 'j6', name: 'Phone', finishedOn: '2025-05-20' };
const undated = { ...laptop, id: 'j5', name: 'House', targetDate: null, moves: [] };

async function renderGoals(projects = [savings, laptop]) {
  const store = { projects, sent: [] as { path: string; body?: unknown }[] };
  mockAppApi({
    accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }],
    categories: [{ id: 'c1', name: 'Tools', type: 'expense', isArchived: false }],
    transactions: [
      {
        id: 't1',
        accountId: 'a1',
        lines: [{ categoryId: null, amount: 500_000, description: null }],
        activityId: null,
        type: 'income',
        amount: 500_000,
        description: 'Salary',
        date: '2025-06-01',
        createdAt: '2025-06-01T00:00:00.000Z',
      },
    ],
  });
  const record = async (request: Request) => {
    const path = `${request.method} ${new URL(request.url).pathname.replace('/api/v1', '')}`;
    const text = await request.text();
    store.sent.push(text ? { path, body: JSON.parse(text) } : { path });
  };
  server.use(
    http.get(apiUrl('/projects'), () => HttpResponse.json(store.projects)),
    http.post(apiUrl('/projects'), async ({ request }) => {
      await record(request);
      return HttpResponse.json(undated, { status: 201 });
    }),
    http.put(apiUrl('/projects/:id'), async ({ request }) => {
      await record(request);
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl('/projects/:id'), async ({ request, params }) => {
      await record(request);
      store.projects = store.projects.filter(({ id }) => id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    ...['/projects/:id/moves', '/projects/:id/finish'].map((path) =>
      http.post(apiUrl(path), async ({ request }) => {
        await record(request);
        return new HttpResponse(null, { status: 204 });
      }),
    ),
    http.delete(apiUrl('/projects/:id/moves/:moveId'), async ({ request, params }) => {
      await record(request);
      store.projects = store.projects.map((project) => ({
        ...project,
        moves: project.moves.filter(({ id }) => id !== params.moveId),
      }));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await renderApp('/budget');
  await screen.findByRole('heading', { name: 'Savings goals' });
  return { store, user: userEvent.setup() };
}

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const goals = () => within(screen.getByRole('list', { name: 'Savings goals' }));
const names = () =>
  goals()
    .getAllByRole('heading')
    .map((heading) => heading.textContent);
const total = () => plain(screen.getByText(/The money stays in your accounts/).parentElement);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Savings goals', () => {
  it('shows what is set aside, in total and for each goal', async () => {
    await renderGoals();

    expect(names()).toEqual(['Savings', 'Laptop']);
    expect(total()).toBe('440 000 Ar set aside. The money stays in your accounts.');
    const [monthly, target] = goals().getAllByRole('listitem').map(plain);
    expect(monthly).toContain('140 000 Ar in total60 000 Ar left of 100 000 Ar this month');
    expect(target).toContain('300 000 Ar of 900 000 Ar');
    expect(
      goals()
        .getAllByRole('img')
        .map((bar) => bar.getAttribute('aria-label')?.replace(/\s/g, ' ')),
    ).toEqual([
      '40 000 Ar set aside this month of 100 000 Ar',
      '300 000 Ar set aside of 900 000 Ar',
    ]);
  });

  it('says what a monthly goal got in another month, not this one', async () => {
    const { user } = await renderGoals([
      { ...savings, moves: [{ ...savings.moves[0], amount: 100_000, date: '2025-06-02' }] },
    ]);
    const page = within(screen.getByRole('main'));
    const goal = () => goals().getAllByRole('listitem').map(plain)[0];
    expect(goal()).toContain('100 000 Ar in totalDone this month');

    await user.click(page.getByRole('button', { name: 'Next month' }));
    await screen.findByRole('list', { name: 'Savings goals' });
    expect(goal()).toContain('100 000 Ar in total100 000 Ar to set aside in July');

    await user.click(page.getByRole('button', { name: 'Previous month' }));
    await user.click(page.getByRole('button', { name: 'Previous month' }));
    await screen.findByRole('list', { name: 'Savings goals' });
    expect(goal()).toContain('100 000 Ar in totalNothing set aside in May');
  });

  it('says what was set aside in an older month', async () => {
    const { user } = await renderGoals([
      { ...savings, moves: [{ ...savings.moves[0], amount: 60_000, date: '2025-05-02' }] },
    ]);
    const page = within(screen.getByRole('main'));

    await user.click(page.getByRole('button', { name: 'Previous month' }));
    await screen.findByRole('list', { name: 'Savings goals' });
    expect(goals().getAllByRole('listitem').map(plain)[0]).toContain('60 000 Ar set aside in May');
  });

  it('says how much to set aside to be in time, or why it does not', async () => {
    await renderGoals([laptop, late, reached, undated]);

    expect(plain(screen.getByText(/a month until/))).toBe('200 000 Ar a month until September');
    expect(screen.getByText('The target date was 1 June')).toBeInTheDocument();
    expect(screen.getByText('Amount reached')).toBeInTheDocument();
    expect(screen.getByText('No target date')).toBeInTheDocument();
  });

  it('adds a project to reach an amount', async () => {
    const { store, user } = await renderGoals([]);

    await user.click(screen.getByRole('button', { name: 'Add goal' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add goal' }));
    await user.click(dialog.getByRole('button', { name: 'Add goal' }));
    expect(dialog.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(dialog.getByText('Amount must be greater than 0')).toBeInTheDocument();

    await user.type(dialog.getByLabelText('Goal name'), ' House ');
    await user.type(dialog.getByLabelText('Amount to reach (Ar)'), '5000');
    await user.type(dialog.getByLabelText('Target date (optional)'), '2025-12-01');
    await user.click(dialog.getByRole('button', { name: 'Add goal' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'POST /projects',
        body: { name: 'House', kind: 'target', amount: 5000, targetDate: '2025-12-01' },
      },
    ]);
  });

  it('drops the target date of a project that becomes monthly', async () => {
    const { store, user } = await renderGoals();

    await user.click(screen.getByRole('button', { name: 'More for Laptop' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit goal' }));
    await user.click(dialog.getByRole('button', { name: 'Save every month' }));
    expect(dialog.queryByLabelText('Target date (optional)')).toBeNull();
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'PUT /projects/j2',
        body: { name: 'Laptop', kind: 'monthly', amount: 900_000, targetDate: null },
      },
    ]);
  });

  it('suggests what is missing this month', async () => {
    const { store, user } = await renderGoals();

    await user.click(screen.getByRole('button', { name: /back: Savings/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Savings' }));
    expect(dialog.getByLabelText('Amount (Ar)')).toHaveValue(groupDigits('60000'));
    await user.click(dialog.getByRole('button', { name: 'Add money' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'POST /projects/j1/moves',
        body: { type: 'add', amount: 60_000, date: '2025-06-15' },
      },
    ]);
  });

  it('shows what is free while adding money, and explains a refusal', async () => {
    const { user } = await renderGoals();
    server.use(
      http.post(apiUrl('/projects/:id/moves'), () =>
        apiError(409, 'NOT_ENOUGH_FREE_MONEY', 'Too much'),
      ),
    );

    await user.click(screen.getByRole('button', { name: /back: Laptop/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Laptop' }));
    expect(plain(dialog.getByText(/Not set aside yet/))).toBe('Not set aside yet: 60 000 Ar');
    await user.type(dialog.getByLabelText('Amount (Ar)'), '70000');
    await user.click(dialog.getByRole('button', { name: 'Add money' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'This is more than what is free to use',
    );
  });

  it('lists the moves of a project, the latest first, and deletes one', async () => {
    const { store, user } = await renderGoals();

    await user.click(screen.getByRole('button', { name: 'More for Savings' }));
    await user.click(await screen.findByRole('menuitem', { name: 'History' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Savings' }));
    const moves = () => sheet.getAllByRole('listitem').map(plain);
    expect(moves()).toEqual([
      'Taken back, 10 June20 000 Ar',
      'Added, 1 June60 000 Ar',
      'Added, 5 April100 000 Ar',
    ]);
    await user.click(sheet.getByRole('button', { name: /^Delete 60.000.Ar, 1 June$/ }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(moves()).toHaveLength(2));
    expect(store.sent).toEqual([{ path: 'DELETE /projects/j1/moves/m2' }]);
  });

  it('finishes a reached project and records the purchase', async () => {
    const { store, user } = await renderGoals([savings, reached]);
    expect(screen.queryByRole('button', { name: 'Finish goal: Savings' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Finish goal: School' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Finish School' }));
    expect(dialog.getByLabelText('Amount (Ar)')).toHaveValue(groupDigits('300000'));
    await user.click(dialog.getByLabelText('Category'));
    await user.click(await screen.findByRole('option', { name: 'Tools' }));
    await user.click(dialog.getByRole('button', { name: 'Finish goal' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'POST /projects/j4/finish',
        body: {
          date: '2025-06-15',
          purchase: { accountId: 'a1', categoryId: 'c1', amount: 300_000 },
        },
      },
    ]);
  });

  it('finishes a project early, without recording an expense', async () => {
    const { store, user } = await renderGoals();

    await user.click(screen.getByRole('button', { name: 'More for Laptop' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Finish goal' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Finish Laptop' }));
    await user.click(dialog.getByLabelText('Record the purchase as an expense'));
    await user.click(dialog.getByRole('button', { name: 'Finish goal' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      { path: 'POST /projects/j2/finish', body: { date: '2025-06-15', purchase: null } },
    ]);
  });

  it('lists finished projects apart, and no longer counts their money', async () => {
    await renderGoals([laptop, finished]);

    expect(names()).toEqual(['Laptop']);
    expect(total()).toContain('300 000 Ar set aside');
    const list = within(screen.getByRole('list', { name: 'Finished' }));
    expect(list.getAllByRole('listitem').map(plain)).toEqual(['Phone20 May900 000 Ar']);
  });

  it('explains that too much is taken back', async () => {
    const { user } = await renderGoals();
    server.use(
      http.post(apiUrl('/projects/:id/moves'), () =>
        apiError(409, 'PROJECT_OVERDRAWN', 'Too much'),
      ),
    );

    await user.click(screen.getByRole('button', { name: /back: Laptop/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Laptop' }));
    await user.click(dialog.getByRole('button', { name: 'Take back' }));
    await user.type(dialog.getByLabelText('Amount (Ar)'), '400000');
    await user.click(dialog.getByRole('button', { name: 'Take back money' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'This is more than what is set aside',
    );
  });

  it('deletes a project', async () => {
    const { store, user } = await renderGoals();

    await user.click(screen.getByRole('button', { name: 'More for Laptop' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Laptop?' }));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(names()).toEqual(['Savings']));
    expect(store.sent).toEqual([{ path: 'DELETE /projects/j2' }]);
  });
});
