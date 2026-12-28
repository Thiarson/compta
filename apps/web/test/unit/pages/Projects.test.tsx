import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, apiUrl, mockDashboardApi } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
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

async function renderProjects(projects = [savings, laptop]) {
  const store = { projects, sent: [] as { path: string; body?: unknown }[] };
  mockDashboardApi({
    accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }],
    categories: [{ id: 'c1', name: 'Tools', type: 'expense', isArchived: false }],
    transactions: [
      {
        id: 't1',
        accountId: 'a1',
        categoryId: null,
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
  await renderApp('/projects');
  await screen.findByText(projects.length > 0 ? 'Set aside' : 'No projects yet.');
  return { store, user: userEvent.setup() };
}

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const figure = (label: string) =>
  plain(screen.getByText(label, { selector: 'dt' }).nextElementSibling);
const names = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Projects page', () => {
  it('shows what is set aside, and what is free to use in the accounts', async () => {
    await renderProjects();

    expect(names()).toEqual(['Savings', 'Laptop']);
    expect(figure('Set aside')).toBe('440 000 Ar');
    expect(figure('Free to use')).toBe('60 000 Ar');
    expect(plain(screen.getByText(/this month/))).toBe('60 000 Ar left of 100 000 Ar this month');
    const months = within(screen.getByRole('list', { name: 'Set aside per month' }));
    expect(months.getAllByRole('listitem').map(plain)).toEqual([
      'Jan0 Ar',
      'Feb0 Ar',
      'Mar0 Ar',
      'Apr100 000 Ar',
      'May0 Ar',
      'Jun40 000 Ar',
    ]);
  });

  it('says how much to set aside to be in time, or why it does not', async () => {
    await renderProjects([laptop, late, reached, undated]);

    expect(plain(screen.getByText(/a month until/))).toBe('200 000 Ar a month until Sep 1');
    expect(screen.getByText('The target date was Jun 1')).toBeInTheDocument();
    expect(screen.getByText('Amount reached')).toBeInTheDocument();
    expect(screen.getByText('No target date')).toBeInTheDocument();
  });

  it('adds a project to reach an amount', async () => {
    const { store, user } = await renderProjects([]);

    await user.click(screen.getByRole('button', { name: 'Add project' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add project' }));
    await user.click(dialog.getByRole('button', { name: 'Add project' }));
    expect(dialog.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(dialog.getByText('Amount must be greater than 0')).toBeInTheDocument();

    await user.type(dialog.getByLabelText('Project name'), ' House ');
    await user.type(dialog.getByLabelText('Amount to reach (Ar)'), '5000');
    await user.type(dialog.getByLabelText('Target date (optional)'), '2025-12-01');
    await user.click(dialog.getByRole('button', { name: 'Add project' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'POST /projects',
        body: { name: 'House', kind: 'target', amount: 5000, targetDate: '2025-12-01' },
      },
    ]);
  });

  it('drops the target date of a project that becomes monthly', async () => {
    const { store, user } = await renderProjects();

    await user.click(screen.getByRole('button', { name: 'More for Laptop' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit project' }));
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
    const { store, user } = await renderProjects();

    await user.click(screen.getByRole('button', { name: /back: Savings/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Savings' }));
    expect(dialog.getByLabelText('Amount (Ar)')).toHaveValue(60_000);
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
    const { user } = await renderProjects();
    server.use(
      http.post(apiUrl('/projects/:id/moves'), () =>
        apiError(409, 'NOT_ENOUGH_FREE_MONEY', 'Too much'),
      ),
    );

    await user.click(screen.getByRole('button', { name: /back: Laptop/ }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Laptop' }));
    expect(plain(dialog.getByText(/Free to use/))).toBe('Free to use: 60 000 Ar');
    await user.type(dialog.getByLabelText('Amount (Ar)'), '70000');
    await user.click(dialog.getByRole('button', { name: 'Add money' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'This is more than what is free to use',
    );
  });

  it('warns when the accounts no longer hold what is set aside', async () => {
    await renderProjects([
      { ...laptop, moves: [{ id: 'm9', amount: 600_000, date: '2025-05-01' }] },
    ]);

    expect(figure('Free to use')).toBe('-100 000 Ar');
    expect(screen.getByText(/More is set aside than your accounts hold/)).toBeInTheDocument();
  });

  it('lists the moves of a project, the latest first, and deletes one', async () => {
    const { store, user } = await renderProjects();

    await user.click(screen.getByRole('button', { name: 'History: Savings' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Savings' }));
    const moves = () => sheet.getAllByRole('listitem').map(plain);
    expect(moves()).toEqual([
      'Taken back · Jun 1020 000 Ar',
      'Added · Jun 160 000 Ar',
      'Added · Apr 5100 000 Ar',
    ]);
    await user.click(sheet.getByRole('button', { name: /^Delete 60.000.Ar, Jun 1$/ }));
    const dialog = within(await screen.findByRole('alertdialog'));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(moves()).toHaveLength(2));
    expect(store.sent).toEqual([{ path: 'DELETE /projects/j1/moves/m2' }]);
  });

  it('finishes a reached project and records the purchase', async () => {
    const { store, user } = await renderProjects([savings, reached]);
    expect(screen.queryByRole('button', { name: 'Finish project: Savings' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Finish project: School' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Finish School' }));
    expect(dialog.getByLabelText('Amount (Ar)')).toHaveValue(300_000);
    await user.click(dialog.getByLabelText('Category'));
    await user.click(await screen.findByRole('option', { name: 'Tools' }));
    await user.click(dialog.getByRole('button', { name: 'Finish project' }));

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
    const { store, user } = await renderProjects();

    await user.click(screen.getByRole('button', { name: 'More for Laptop' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Finish project' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Finish Laptop' }));
    await user.click(dialog.getByLabelText('Record the purchase as an expense'));
    await user.click(dialog.getByRole('button', { name: 'Finish project' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      { path: 'POST /projects/j2/finish', body: { date: '2025-06-15', purchase: null } },
    ]);
  });

  it('lists finished projects apart, and no longer counts their money', async () => {
    await renderProjects([laptop, finished]);

    expect(names()).toEqual(['Laptop', 'Finished']);
    expect(figure('Set aside')).toBe('300 000 Ar');
    const list = within(screen.getByRole('list', { name: 'Finished' }));
    expect(list.getAllByRole('listitem').map(plain)).toEqual(['PhoneMay 20900 000 Ar']);
  });

  it('explains that too much is taken back', async () => {
    const { user } = await renderProjects();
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
    const { store, user } = await renderProjects();

    await user.click(screen.getByRole('button', { name: 'More for Laptop' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Laptop?' }));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(names()).toEqual(['Savings']));
    expect(store.sent).toEqual([{ path: 'DELETE /projects/j2' }]);
  });

  it('shows the projects of the target date picked in the calendar', async () => {
    const { user } = await renderProjects([savings, { ...laptop, targetDate: '2025-06-20' }]);

    await user.click(screen.getByRole('button', { name: /June 20, 2025.*Laptop: target date/ }));
    expect(names()).toEqual(['Laptop']);

    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(names()).toEqual(['Savings', 'Laptop']);
  });
});
