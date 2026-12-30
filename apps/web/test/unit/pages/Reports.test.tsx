import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, apiUrl, mockAppApi } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';
import { tx } from '@test/helpers/transactions';

import type {
  ActivityReportResponse,
  AllActivitiesResponse,
  AllTransactionResponse,
} from '@compta/contracts';

const activities: AllActivitiesResponse = [
  { id: 'v1', parentId: null, name: 'Workshop', isArchived: false },
  { id: 'v2', parentId: null, name: 'Garden', isArchived: false },
  { id: 'v3', parentId: 'v2', name: 'Orchard', isArchived: false },
  { id: 'v4', parentId: null, name: 'Old shed', isArchived: true },
  { id: 'v5', parentId: null, name: 'Unused', isArchived: true },
];
const june: ActivityReportResponse = [
  { activityId: 'v2', categoryId: 'c1', type: 'expense', amount: 300 },
  { activityId: 'v2', categoryId: 'c2', type: 'income', amount: 1000 },
  { activityId: 'v2', categoryId: null, type: 'expense', amount: 500 },
  { activityId: 'v3', categoryId: 'c1', type: 'expense', amount: 300 },
  { activityId: 'v4', categoryId: null, type: 'expense', amount: 50 },
];
const reports: Record<string, ActivityReportResponse> = {
  '2025-06': june,
  '2024': [{ activityId: 'v1', categoryId: null, type: 'expense', amount: 70 }],
  all: [{ activityId: 'v1', categoryId: null, type: 'income', amount: 9000 }],
};
const transactions: AllTransactionResponse = [
  { ...tx('t1', 'a1', 'income', 10_000, 'Salary', '2025-06-15'), categoryId: 'c2' },
  { ...tx('t2', 'a1', 'expense', 2_500, 'Hammer', '2025-06-15'), categoryId: 'c1' },
  tx('t3', 'a1', 'expense', 7_500, 'Bus', '2025-03-10'),
  tx('t4', 'a1', 'income', 300, 'Old gift', '2024-12-01'),
];

async function renderReports({
  withActivities = [],
  initial = transactions,
  path = '/reports',
}: {
  withActivities?: AllActivitiesResponse;
  initial?: AllTransactionResponse;
  path?: string;
} = {}) {
  mockAppApi({
    accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }],
    transactions: initial,
    activities: withActivities,
    categories: [
      { id: 'c1', name: 'Tools', type: 'expense', isArchived: true },
      { id: 'c2', name: 'Sales', type: 'income', isArchived: false },
    ],
  });
  server.use(
    http.get(apiUrl('/activities/report'), ({ request }) =>
      HttpResponse.json(reports[new URL(request.url).searchParams.get('period') ?? 'all'] ?? []),
    ),
  );
  const { router } = await renderApp(path);
  await screen.findByText(/came in and|No income or expenses/);
  return Object.assign(userEvent.setup(), { router });
}

const plain = (element: Element | null | undefined) => element?.textContent?.replace(/\s/g, ' ');
const page = () => within(screen.getByRole('main'));
const headline = () => plain(screen.getByText(/came in and/).previousElementSibling);
const rowsOf = (region: string) =>
  within(screen.getByRole('region', { name: region }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => [...row.children].map(plain));
const results = () => rowsOf('Result by activity');
const choosePeriod = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(within(screen.getByRole('group', { name: 'Period' })).getByRole('button', { name }));

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Reports', () => {
  it('say what was kept in the month, and where the money went', async () => {
    await renderReports();

    expect(headline()).toBe('You kept 7 500 Ar');
    expect(plain(screen.getByText(/came in and/))).toBe('10 000 Ar came in and 2 500 Ar went out.');
    expect(rowsOf('Where the money went')).toEqual([['Tools', '', '100%', '2 500 Ar']]);
    expect(screen.queryByRole('region', { name: 'Money in and out' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Result by activity' })).toBeNull();
  });

  it('compare the months of a year', async () => {
    const user = await renderReports();
    await choosePeriod(user, 'Year');

    await waitFor(() => expect(headline()).toBe('You kept 0 Ar this year'));
    const chart = within(screen.getByRole('region', { name: 'Money in and out' }));
    const months = chart.getAllByRole('button');
    expect(months).toHaveLength(12);
    const detail = () => plain(months[0].closest('section')!.querySelector('[aria-live]'));
    expect(detail()).toBe('June 2025: 10 000 Ar in, 2 500 Ar out, 7 500 Ar kept');

    await user.click(months[2]);
    expect(detail()).toBe('March 2025: 0 Ar in, 7 500 Ar out, 7 500 Ar short');
    expect(months[2]).toHaveAttribute('aria-pressed', 'true');
    expect(rowsOf('Where the money went')).toEqual([
      ['Uncategorized', '', '75%', '7 500 Ar'],
      ['Tools', '', '25%', '2 500 Ar'],
    ]);
  });

  it('cover all time, without arrows', async () => {
    const user = await renderReports();
    await choosePeriod(user, 'All time');

    await waitFor(() => expect(headline()).toBe('You kept 300 Ar'));
    expect(page().queryByRole('button', { name: /^(Previous|Next) / })).toBeNull();
    expect(
      within(screen.getByRole('region', { name: 'Money in and out' })).getAllByRole('button'),
    ).toHaveLength(2);
  });

  it('say when more was spent than earned, or nothing recorded', async () => {
    const user = await renderReports({
      initial: [tx('t1', 'a1', 'expense', 700, 'Bus', '2025-05-10')],
    });
    expect(screen.getByText('No income or expenses in this period.')).toBeInTheDocument();

    await user.click(page().getByRole('button', { name: 'Previous month' }));

    await waitFor(() => expect(headline()).toBe('You spent 700 Ar more than you earned'));
  });

  it('group the smallest categories', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...tx(`t${i}`, 'a1', 'expense', i === 0 ? 5 : 1000 - i, 'Item', '2025-06-10'),
      categoryId: `x${i}`,
    }));
    await renderReports({ initial: many });

    const rows = rowsOf('Where the money went');
    expect(rows).toHaveLength(9);
    // 991 + 990 + 989 + 5
    expect(rows[8]).toEqual(['Everything else', '', '27%', '2 975 Ar']);
    expect(page().queryByRole('link', { name: 'Everything else' })).toBeNull();
  });

  it('open the transactions of a category, and keep the period on the way back', async () => {
    const user = await renderReports();
    await choosePeriod(user, 'Year');
    await user.click(await screen.findByRole('link', { name: 'Uncategorized' }));

    await waitFor(() => expect(user.router.state.location.pathname).toBe('/transactions'));
    expect(user.router.state.location.search).toEqual({
      period: 'year',
      month: '2025-06',
      type: 'expense',
      category: 'none',
    });
    expect(await screen.findByText('Bus')).toBeInTheDocument();
    expect(screen.queryByText('Hammer')).toBeNull();

    user.router.history.back();
    await waitFor(() => expect(headline()).toBe('You kept 0 Ar this year'));
  });

  it('open on the period of the address, or this month when it is not valid', async () => {
    await renderReports({ path: '/reports?period=year&month=2024-12' });
    expect(headline()).toBe('You kept 300 Ar');
    cleanup();

    await renderReports({ path: '/reports?period=week&month=2024-13' });
    expect(headline()).toBe('You kept 7 500 Ar');
  });

  it('offer a retry when they fail to load', async () => {
    const user = await renderReports({ withActivities: activities });
    server.use(
      http.get(apiUrl('/activities/report'), () => apiError(500, 'INTERNAL', 'Database down')),
    );
    await user.click(page().getByRole('button', { name: 'Previous month' }));

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('Result by activity', () => {
  const renderActivities = (initial: AllTransactionResponse = []) =>
    renderReports({ withActivities: activities, initial });

  it('lists each activity, and archived ones only when they have amounts', async () => {
    await renderActivities();

    expect(results()).toEqual([
      ['Garden', '1 000 Ar', '800 Ar', '200 Ar'],
      ['Orchard', '0 Ar', '300 Ar', '−300 Ar'],
      ['Old shed (archived)', '0 Ar', '50 Ar', '−50 Ar'],
      ['Workshop', '0 Ar', '0 Ar', '0 Ar'],
      ['Total', '1 000 Ar', '850 Ar', '150 Ar'],
    ]);
    expect(headline()).toBe('You kept 150 Ar');
  });

  it('counts what was recorded without an activity as shared costs', async () => {
    const user = await renderActivities([
      { ...tx('t1', 'a1', 'expense', 100, 'Paper', '2025-06-02'), categoryId: 'c1' },
      { ...tx('t2', 'a1', 'expense', 20, 'Pens', '2025-06-03'), categoryId: 'c1' },
      { ...tx('t3', 'a1', 'expense', 9, 'Seeds', '2025-06-03'), activityId: 'v2' },
      tx('t4', 'a1', 'expense', 999, 'Older', '2025-05-03'),
    ]);

    expect(results().slice(-2)).toEqual([
      ['Shared costs', '0 Ar', '120 Ar', '−120 Ar'],
      ['Total', '1 000 Ar', '970 Ar', '30 Ar'],
    ]);
    await user.click(screen.getByRole('button', { name: 'Shared costs' }));
    expect(results().at(-2)).toEqual(['Tools', '', '120 Ar', '']);
  });

  it('opens an activity to show its categories, income first', async () => {
    const user = await renderActivities();
    const garden = screen.getByRole('button', { name: 'Garden', expanded: false });

    await user.click(garden);

    expect(garden).toHaveAttribute('aria-expanded', 'true');
    expect(results().slice(1, 4)).toEqual([
      ['Sales', '1 000 Ar', '', ''],
      ['Uncategorized', '', '500 Ar', ''],
      ['Tools', '', '300 Ar', ''],
    ]);
    // nothing to show
    expect(screen.getByRole('button', { name: 'Workshop' })).toBeDisabled();
  });

  it('shows debts below the categories, without changing the result', async () => {
    const user = await renderActivities();
    server.use(
      http.get(apiUrl('/activities/report'), () =>
        HttpResponse.json([
          { activityId: 'v1', categoryId: null, type: 'income', amount: 1000 },
          { activityId: 'v1', categoryId: null, type: 'debt', amount: -300 },
        ]),
      ),
    );
    await user.click(page().getByRole('button', { name: 'Previous month' }));

    await waitFor(() =>
      expect(results().at(-2)).toEqual(['Workshop', '1 000 Ar', '0 Ar', '1 000 Ar']),
    );
    await user.click(screen.getByRole('button', { name: 'Workshop' }));

    expect(results().slice(-4, -1)).toEqual([
      ['Uncategorized', '1 000 Ar', '', ''],
      ['Debts and repayments', '−300 Ar'],
      ['Left after debts', '700 Ar'],
    ]);
  });

  it('follows the period', async () => {
    const user = await renderActivities();
    const workshop = () => results().at(-2);

    await choosePeriod(user, 'Year');
    await user.click(page().getByRole('button', { name: 'Previous year' }));
    await waitFor(() => expect(workshop()).toEqual(['Workshop', '0 Ar', '70 Ar', '−70 Ar']));

    await choosePeriod(user, 'All time');
    await waitFor(() => expect(workshop()).toEqual(['Workshop', '9 000 Ar', '0 Ar', '9 000 Ar']));
  });
});
