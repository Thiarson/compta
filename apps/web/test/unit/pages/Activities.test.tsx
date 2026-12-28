import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, apiUrl, mockDashboardApi } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type {
  ActivityReportResponse,
  AllActivitiesResponse,
  CreateActivityBody,
} from '@compta/contracts';

const activities: AllActivitiesResponse = [
  { id: 'v1', parentId: null, name: 'Workshop', isArchived: false },
  { id: 'v2', parentId: null, name: 'Garden', isArchived: false },
  { id: 'v3', parentId: 'v2', name: 'Orchard', isArchived: false },
  { id: 'v4', parentId: null, name: 'Old shed', isArchived: true },
  { id: 'v5', parentId: null, name: 'Unused', isArchived: true },
];

const reports: Record<string, ActivityReportResponse> = {
  '2025-06': [
    { activityId: 'v2', categoryId: 'c1', type: 'expense', amount: 300 },
    { activityId: 'v2', categoryId: 'c2', type: 'income', amount: 1000 },
    { activityId: 'v2', categoryId: null, type: 'expense', amount: 500 },
    { activityId: 'v3', categoryId: 'c1', type: 'expense', amount: 300 },
    { activityId: 'v4', categoryId: null, type: 'expense', amount: 50 },
  ],
  '2024': [{ activityId: 'v1', categoryId: null, type: 'expense', amount: 70 }],
  all: [{ activityId: 'v1', categoryId: null, type: 'income', amount: 9000 }],
};

async function renderActivities(initial = activities) {
  const store = { list: initial, posted: [] as CreateActivityBody[] };
  mockDashboardApi({
    accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }],
    categories: [
      { id: 'c1', name: 'Tools', type: 'expense', isArchived: true },
      { id: 'c2', name: 'Sales', type: 'income', isArchived: false },
    ],
  });
  server.use(
    http.get(apiUrl('/activities'), () => HttpResponse.json(store.list)),
    http.get(apiUrl('/activities/report'), ({ request }) =>
      HttpResponse.json(reports[new URL(request.url).searchParams.get('period') ?? 'all'] ?? []),
    ),
    http.post(apiUrl('/activities'), async ({ request }) => {
      const body = (await request.json()) as CreateActivityBody;
      store.posted.push(body);
      const created = { ...body, id: 'v-new', isArchived: false };
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/activities/:id'), async ({ params, request }) => {
      const { name } = (await request.json()) as { name: string };
      store.list = store.list.map((item) => (item.id === params.id ? { ...item, name } : item));
      return HttpResponse.json(store.list.find((item) => item.id === params.id));
    }),
    http.delete(apiUrl('/activities/:id'), ({ params }) => {
      store.list = store.list.map((item) =>
        item.id === params.id || item.parentId === params.id ? { ...item, isArchived: true } : item,
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await renderApp('/activities');
  await screen.findByText('Your activities');
  return { store, user: userEvent.setup() };
}

const listed = () =>
  within(screen.getByRole('list', { name: 'Your activities' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const reportRows = async () =>
  within(await screen.findByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent?.replace(/\s/g, ' ')),
    );
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Activities page', () => {
  it('lists active activities by name, each parent followed by its children', async () => {
    await renderActivities();

    expect(listed()).toEqual(['Garden', 'Orchard', 'Workshop']);
  });

  it('shows no report until an activity exists, and no parent to choose', async () => {
    const { user, store } = await renderActivities([]);
    expect(screen.getByText('No activities yet.')).toBeInTheDocument();
    expect(screen.queryByText('Report')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Add activity' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add activity' }));
    expect(dialog.queryByLabelText('Part of')).toBeNull();
    await user.type(dialog.getByLabelText('Activity name'), '  Garden ');
    await user.click(dialog.getByRole('button', { name: 'Add activity' }));

    await dialogClosed();
    expect(store.posted).toEqual([{ name: 'Garden', parentId: null }]);
    expect(await screen.findByText('Report')).toBeInTheDocument();
  });

  it('adds an activity inside another, offering only active top-level ones', async () => {
    const { user, store } = await renderActivities();

    await user.click(screen.getByRole('button', { name: 'Add activity' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText('Activity name'), 'Pond');
    await user.click(dialog.getByLabelText('Part of'));
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([
      'No activity',
      'Garden',
      'Workshop',
    ]);
    await user.click(options[1]);
    await user.click(dialog.getByRole('button', { name: 'Add activity' }));

    await dialogClosed();
    expect(store.posted).toEqual([{ name: 'Pond', parentId: 'v2' }]);
    expect(listed()).toEqual(['Garden', 'Orchard', 'Pond', 'Workshop']);
  });

  it('explains a name that is too short', async () => {
    const { user, store } = await renderActivities();

    await user.click(screen.getByRole('button', { name: 'Add activity' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText('Activity name'), 'a');
    await user.click(dialog.getByRole('button', { name: 'Add activity' }));

    expect(await dialog.findByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(store.posted).toEqual([]);
  });

  it('renames an activity, whose parent cannot change', async () => {
    const { user } = await renderActivities();

    await user.click(screen.getByRole('button', { name: 'Edit Garden / Orchard' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit activity' }));
    expect(dialog.queryByLabelText('Part of')).toBeNull();
    await user.clear(dialog.getByLabelText('Activity name'));
    await user.type(dialog.getByLabelText('Activity name'), 'Pond');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(listed()).toEqual(['Garden', 'Pond', 'Workshop']);
  });

  it('archives an activity after confirmation, keeping it in the report', async () => {
    const { user } = await renderActivities();

    await user.click(screen.getByRole('button', { name: 'Archive Garden' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Archive Garden?' }));
    await user.click(dialog.getByRole('button', { name: 'Archive' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(listed()).toEqual(['Workshop']);
    expect((await reportRows()).map(([name]) => name)).toContain('Garden (archived)');
  });

  it('offers a retry when the activities fail to load', async () => {
    mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    server.use(http.get(apiUrl('/activities'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/activities');

    const retry = await screen.findByRole('button', { name: 'Try again' });
    server.use(http.get(apiUrl('/activities'), () => HttpResponse.json([])));
    await userEvent.setup().click(retry);

    expect(await screen.findByText('No activities yet.')).toBeInTheDocument();
  });
});

describe('Activity report', () => {
  it('shows the result of each activity, and archived ones only when they have amounts', async () => {
    await renderActivities();

    expect(await reportRows()).toEqual([
      ['Garden', '1 000 Ar', '800 Ar', '200 Ar'],
      ['Orchard', '0 Ar', '300 Ar', '-300 Ar'],
      ['Old shed (archived)', '0 Ar', '50 Ar', '-50 Ar'],
      ['Workshop', '0 Ar', '0 Ar', '0 Ar'],
    ]);
  });

  it('opens an activity to show its categories, income first', async () => {
    const { user } = await renderActivities();
    const garden = await screen.findByRole('button', { name: 'Garden', expanded: false });

    await user.click(garden);

    expect(garden).toHaveAttribute('aria-expanded', 'true');
    expect((await reportRows()).slice(1, 4)).toEqual([
      ['Sales', '1 000 Ar', '', ''],
      ['Uncategorized', '', '500 Ar', ''],
      ['Tools', '', '300 Ar', ''],
    ]);
  });

  it('shows debts below the categories, without changing the result', async () => {
    const { user } = await renderActivities();
    server.use(
      http.get(apiUrl('/activities/report'), () =>
        HttpResponse.json([
          { activityId: 'v1', categoryId: null, type: 'income', amount: 1000 },
          { activityId: 'v1', categoryId: null, type: 'debt', amount: -300 },
        ]),
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await waitFor(async () =>
      expect((await reportRows()).at(-1)).toEqual(['Workshop', '1 000 Ar', '0 Ar', '1 000 Ar']),
    );
    await user.click(screen.getByRole('button', { name: 'Workshop' }));

    expect((await reportRows()).slice(-3)).toEqual([
      ['Uncategorized', '1 000 Ar', '', ''],
      ['Debts and repayments', '-300 Ar'],
      ['Left after debts', '700 Ar'],
    ]);
  });

  it('moves from month to month', async () => {
    const { user } = await renderActivities();
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    expect(screen.getByText('May 2025')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await reportRows())[0]).toEqual(['Garden', '0 Ar', '0 Ar', '0 Ar']),
    );

    await user.click(screen.getByRole('button', { name: 'This month' }));
    expect((await reportRows())[0]).toEqual(['Garden', '1 000 Ar', '800 Ar', '200 Ar']);
  });

  it('keeps an activity open when the period changes', async () => {
    const { user } = await renderActivities();
    await user.click(await screen.findByRole('button', { name: 'Garden', expanded: false }));

    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await waitFor(async () =>
      expect((await reportRows())[0]).toEqual(['Garden', '0 Ar', '0 Ar', '0 Ar']),
    );
    expect(screen.getByRole('button', { name: 'Garden', expanded: true })).toBeInTheDocument();
  });

  it('covers a year, or all time without arrows', async () => {
    const { user } = await renderActivities();
    const workshop = async () => (await reportRows()).at(-1);
    const period = within(await screen.findByRole('group', { name: 'Period' }));
    expect(period.queryByRole('button', { name: 'Day' })).toBeNull();

    await user.click(period.getByRole('button', { name: 'Year' }));
    await user.click(screen.getByRole('button', { name: 'Previous year' }));
    await waitFor(async () =>
      expect(await workshop()).toEqual(['Workshop', '0 Ar', '70 Ar', '-70 Ar']),
    );

    await user.click(period.getByRole('button', { name: 'All time' }));
    await waitFor(async () =>
      expect(await workshop()).toEqual(['Workshop', '9 000 Ar', '0 Ar', '9 000 Ar']),
    );
    expect(screen.queryByRole('button', { name: 'Previous year' })).toBeNull();
  });

  it('offers a retry when the report fails to load', async () => {
    const { user } = await renderActivities();
    server.use(
      http.get(apiUrl('/activities/report'), () => apiError(500, 'INTERNAL', 'Database down')),
    );
    await user.click(await screen.findByRole('button', { name: 'Previous month' }));

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(listed()).toHaveLength(3);
  });
});
