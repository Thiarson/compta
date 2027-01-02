import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoA11yViolations } from '@test/helpers/a11y';
import { apiUrl, mockScheduledPayments, verifiedUser } from '@test/helpers/handlers';
import { server } from '@test/helpers/server';
import {
  activities,
  renderWithTransactions,
  transactions,
  transfer,
  tx,
  type User,
} from '@test/helpers/transactions';

import type { AllActivitiesResponse } from '@compta/contracts';

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const payment = {
  id: 'p1',
  name: 'Internet',
  amount: 20_000,
  isApproximate: false,
  repeat: 'once' as const,
  dueDate: '2025-06-12',
  dueDay: 12,
  categoryId: null,
  activityId: null,
};

beforeEach(() => {
  // "today" is Sunday 15 June 2025; only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const nav = (name = 'Main menu') => within(screen.getByRole('navigation', { name }));
const linkNames = (name?: string) =>
  nav(name)
    .getAllByRole('link')
    .map((link) => link.textContent);

async function renderShell({
  withActivities = [],
  initial = transactions,
}: { withActivities?: AllActivitiesResponse; initial?: typeof transactions } = {}) {
  const app = await renderWithTransactions('/bills', { initial, activities: withActivities });
  await screen.findByRole('heading', { name: 'Bills and debts' });
  return app;
}

describe('Sidebar', () => {
  it('links to every page, and marks the current one', async () => {
    const { user, router } = await renderShell();
    expect(linkNames()).toEqual(['Home', 'Transactions', 'Budget', 'Bills and debts', 'Reports']);
    expect(nav().getByRole('link', { name: 'Bills and debts' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(nav().getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');

    await user.click(nav().getByRole('link', { name: 'Reports' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/reports'));
  });

  it('shows the total of the accounts, then each one', async () => {
    const { user } = await renderShell();
    const summary = screen.getByText('Accounts').closest('summary')!;
    expect(plain(summary)).toBe('Accounts106 499 Ar');

    await user.click(summary);

    const list = screen.getByRole('list', { name: 'Accounts' });
    expect(within(list).getAllByRole('listitem').map(plain)).toEqual([
      'Cash6 500 Ar',
      'Bank99 999 Ar',
    ]);
  });

  it('has the same pages for a business, the reports first', async () => {
    await renderShell({ withActivities: activities });

    expect(linkNames()).toEqual(['Home', 'Transactions', 'Reports', 'Bills and debts', 'Budget']);
  });

  it('says who is signed in, and opens the settings', async () => {
    const { user, router } = await renderShell();

    await user.click(screen.getByRole('button', { name: verifiedUser.username }));
    const menu = within(await screen.findByRole('menu'));
    expect(menu.getByText(verifiedUser.email)).toBeInTheDocument();
    expect(menu.getByRole('menuitemradio', { name: 'English' })).toBeChecked();
    await expectNoA11yViolations(screen.getByRole('menu'));
    await user.click(menu.getByRole('menuitem', { name: 'Settings' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
  });

  it('logs out and goes to /login', async () => {
    const { user, router } = await renderShell();
    server.use(http.post(apiUrl('/auth/logout'), () => new HttpResponse(null, { status: 204 })));

    await user.click(screen.getByRole('button', { name: verifiedUser.username }));
    await user.click(await screen.findByRole('menuitem', { name: 'Log out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByText('Signed out')).toBeInTheDocument();
  });
});

describe('Calendar', () => {
  const day = (name: string) => screen.getByRole('button', { name });
  const openDay = async (user: User, name: string, title: string) => {
    await user.click(day(name));
    return within(await screen.findByRole('dialog', { name: title }));
  };

  async function renderCalendar() {
    const app = await renderShell();
    mockScheduledPayments([
      payment,
      { ...payment, id: 'p2', name: 'Water', dueDate: '2025-06-20' },
    ]);
    await app.queryClient.invalidateQueries();
    await screen.findByRole('button', { name: '20 June, To pay' });
    return app;
  }

  it('says which days have something recorded, to pay or late', async () => {
    await renderCalendar();

    expect(day('10 June, Recorded')).toBeInTheDocument();
    expect(day('12 June, Late')).toBeInTheDocument();
    expect(day('11 June')).toBeInTheDocument();
  });

  it('opens a day beside it, and goes on to another', async () => {
    const { user } = await renderCalendar();

    const tuesday = await openDay(user, '10 June, Recorded', 'Tuesday 10 June');
    expect(tuesday.getByText('Bus')).toBeInTheDocument();
    expect(plain(tuesday.getByText(/spent$/))).toBe('1 000 Ar spent');

    const thursday = await openDay(user, '12 June, Late', 'Thursday 12 June');
    expect(thursday.getByText('Internet')).toBeInTheDocument();
    expect(thursday.getByText('Late by 3 days')).toBeInTheDocument();
    expect(thursday.getByText('Nothing recorded that day.')).toBeInTheDocument();
    await expectNoA11yViolations(screen.getByRole('dialog'));

    await user.click(thursday.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('filters what is recorded by activity, from day to day, but not what is to pay', async () => {
    const { user, queryClient } = await renderShell({
      withActivities: activities,
      initial: [
        { ...tx('t1', 'a1', 'expense', 100, 'Seeds', '2025-06-12'), activityId: 'v2' },
        tx('t2', 'a1', 'expense', 400, 'Lunch', '2025-06-12'),
        tx('t3', 'a1', 'expense', 1000, 'Bus', '2025-06-10'),
      ],
    });
    mockScheduledPayments([payment]);
    await queryClient.invalidateQueries();
    await screen.findByRole('button', { name: '12 June, Recorded, Late' });
    const thursday = await openDay(user, '12 June, Recorded, Late', 'Thursday 12 June');

    await user.click(thursday.getByRole('combobox', { name: 'Activity' }));
    await user.click(await screen.findByRole('option', { name: 'Garden' }));

    await waitFor(() => expect(thursday.queryByText('Lunch')).toBeNull());
    expect(thursday.getByText('Seeds')).toBeInTheDocument();
    expect(thursday.getByText('Internet')).toBeInTheDocument();
    expect(plain(thursday.getByText(/spent$/))).toBe('100 Ar spent');

    const tuesday = await openDay(user, '10 June, Recorded', 'Tuesday 10 June');
    expect(tuesday.getByText('No transactions match.')).toBeInTheDocument();
  });

  it('closes the day when another page is opened', async () => {
    const { user } = await renderCalendar();
    await openDay(user, '10 June, Recorded', 'Tuesday 10 June');

    await user.click(nav().getByRole('link', { name: 'Budget' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the day in the history once, so that Back closes it', async () => {
    const { user, router } = await renderCalendar();
    await openDay(user, '10 June, Recorded', 'Tuesday 10 June');
    await openDay(user, '12 June, Late', 'Thursday 12 June');
    expect(router.state.location.search).toEqual({ opened: '2025-06-12' });

    router.history.back();

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/bills');
    expect(router.state.location.search).toEqual({});
  });

  it('opens the day of the URL, and closes it on the same page', async () => {
    const { user, router } = await renderWithTransactions('/bills?opened=2025-06-10');
    const tuesday = within(await screen.findByRole('dialog', { name: 'Tuesday 10 June' }));

    await user.click(tuesday.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/bills');
  });

  it('goes from day to day with arrows on a phone', async () => {
    vi.stubGlobal('innerWidth', 390);
    const { user } = await renderWithTransactions('/bills?opened=2025-06-10');
    const tuesday = within(await screen.findByRole('dialog', { name: 'Tuesday 10 June' }));

    await user.click(tuesday.getByRole('button', { name: 'Next day' }));
    const wednesday = within(await screen.findByRole('dialog', { name: 'Wednesday 11 June' }));
    await expectNoA11yViolations(screen.getByRole('dialog'));
    await user.click(wednesday.getByRole('button', { name: 'Previous day' }));

    expect(await screen.findByRole('dialog', { name: 'Tuesday 10 June' })).toBeInTheDocument();
  });

  it('pays a bill, edits a transaction and adds one from a day, then returns to it', async () => {
    const { user, store } = await renderCalendar();

    const thursday = await openDay(user, '12 June, Late', 'Thursday 12 June');
    await user.click(thursday.getByRole('button', { name: 'Pay Internet, 12 June' }));
    await screen.findByRole('dialog', { name: 'Pay Internet' });
    await user.keyboard('{Escape}');
    await screen.findByRole('dialog', { name: 'Thursday 12 June' });

    const tuesday = await openDay(user, '10 June, Recorded', 'Tuesday 10 June');
    await user.click(tuesday.getByRole('button', { name: 'Edit Bus' }));
    await screen.findByRole('dialog', { name: 'Edit transaction' });
    await user.keyboard('{Escape}');

    const again = within(await screen.findByRole('dialog', { name: 'Tuesday 10 June' }));
    await user.click(again.getByRole('button', { name: 'Add for this day' }));
    const panel = within(await screen.findByRole('dialog', { name: 'Add transaction' }));
    await user.type(panel.getByLabelText('Amount'), '700');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));
    await waitFor(() => expect(store.posted).toMatchObject([{ date: '2025-06-10' }]));
    expect(await screen.findByRole('dialog', { name: 'Tuesday 10 June' })).toBeInTheDocument();
  });

  it('moves from month to month, past the end of the year', async () => {
    const { user } = await renderCalendar();
    for (let i = 0; i < 7; i++) {
      await user.click(screen.getByRole('button', { name: 'Next month' }));
    }

    expect(screen.getByText('January 2026')).toBeInTheDocument();
    expect(day('15 January')).toBeInTheDocument();
  });
});

describe('Searching transactions', () => {
  const older = tx('t5', 'a1', 'expense', 4200, 'Café with Sam', '2025-03-02');

  async function openSearch(
    initial = [...transactions, older],
    withActivities: AllActivitiesResponse = [],
  ) {
    const app = await renderShell({ initial, withActivities });
    await app.user.click(screen.getByRole('button', { name: 'Search' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Search transactions' }));
    return { ...app, dialog, input: dialog.getByRole('combobox', { name: 'Search transactions' }) };
  }

  it('finds any day of any account, ignoring case and accents', async () => {
    const { user, dialog, input } = await openSearch();
    expect(dialog.queryByRole('option')).toBeNull();

    await user.type(input, 'CAFE');
    expect(plain(dialog.getByRole('option'))).toBe(
      'Café with Sam−4 200 Ar2 Mar 2025Account CashCategory Uncategorized',
    );
    expect(dialog.getByText('1 result')).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'Other account');
    expect(dialog.getByRole('option')).toHaveTextContent('Other account');
  });

  it('matches amounts, and says so when nothing does', async () => {
    const { user, dialog, input } = await openSearch();

    await user.type(input, '4 200');
    expect(dialog.getByRole('option')).toHaveTextContent('Café with Sam');

    await user.type(input, '9');
    expect(dialog.queryByRole('option')).toBeNull();
    expect(dialog.getByText('No matching transactions.')).toBeInTheDocument();
  });

  it('shows the first 10 matches, and all of them on the transactions page', async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      tx(`m${i}`, 'a1', 'expense', 100, `Ticket ${i}`, '2025-01-05'),
    );
    const { user, router, dialog, input } = await openSearch(many);

    await user.type(input, 'ticket');

    expect(dialog.getAllByRole('option')).toHaveLength(10);
    expect(dialog.getByText('12 results')).toBeInTheDocument();
    expect(plain(dialog.getByText(/^Money out/))).toBe('Money out −1 200 Ar');

    await user.click(dialog.getByRole('link', { name: 'See all in Transactions' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/transactions'));
    expect(router.state.location.search).toEqual({ period: 'all', q: 'ticket' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.click(await screen.findByRole('button', { name: 'Edit search “ticket”' }));
    expect(await screen.findByRole('combobox', { name: 'Search transactions' })).toHaveValue(
      'ticket',
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.keyboard('{Control>}k{/Control}');
    expect(await screen.findByRole('combobox', { name: 'Search transactions' })).toHaveValue('');
  });

  it('finds every word anywhere, and shows where', async () => {
    const shopping = {
      ...tx('t6', 'a1', 'expense', 9000, 'Market', '2025-06-01'),
      activityId: 'v2',
      lines: [
        { categoryId: null, amount: 5000, description: null },
        { categoryId: 'c1', amount: 3000, description: 'Snacks' },
        { categoryId: 'c3', amount: 1000, description: 'Soap' },
      ],
    };
    const { user, dialog, input } = await openSearch([...transactions, shopping], activities);

    await user.type(input, 'food orchard cash');

    const option = dialog.getByRole('option');
    expect(plain(option)).toContain('Activity Garden / Orchard');
    expect(plain(option)).toContain('Snacks (Food) 3 000 Ar+2 more');
    expect([...option.querySelectorAll('mark')].map(plain)).toEqual([
      'Cash',
      'Food',
      'Orchard',
      'Food',
    ]);

    await user.clear(input);
    await user.type(input, 'market');
    expect(plain(dialog.getByRole('option'))).toContain(
      'Uncategorized 5 000 ArSnacks (Food) 3 000 Ar+1 more',
    );
  });

  it('shows both accounts and the fees of a transfer', async () => {
    const withFees = {
      ...transfer('t7', 'a2', 'a1', 50_000),
      lines: [{ categoryId: null, amount: 500, description: 'Operator' }],
    };
    const { user, dialog, input } = await openSearch([withFees]);

    await user.type(input, 'bank');

    const option = plain(dialog.getByRole('option'));
    expect(option).toContain('Account Bank to Cash');
    expect(option).toContain('Fees 500 Ar');
  });

  it('matches an amount from its start only', async () => {
    const { user, dialog, input } = await openSearch();

    await user.type(input, '200');

    expect(dialog.queryByRole('option')).toBeNull();
  });

  it('opens the day of the chosen result', async () => {
    const { user, input } = await openSearch();

    await user.type(input, 'sam{Enter}');

    const day = within(await screen.findByRole('dialog', { name: 'Sunday 2 March' }));
    expect(day.getByText('Café with Sam')).toBeInTheDocument();
  });

  it('opens with Ctrl+K, empty again, and closes with Escape', async () => {
    const { user, input } = await openSearch();
    await user.type(input, 'sam');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.keyboard('{Control>}k{/Control}');

    expect(await screen.findByRole('combobox', { name: 'Search transactions' })).toHaveValue('');
  });

  it('does not open on top of another dialog', async () => {
    const { user } = await renderShell();
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    await screen.findByRole('dialog');

    await user.keyboard('{Control>}k{/Control}');

    expect(screen.queryByRole('combobox', { name: 'Search transactions' })).toBeNull();
  });
});

describe('On a phone', () => {
  beforeEach(() => vi.stubGlobal('innerWidth', 390));
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the main pages at the bottom, and the others in a menu', async () => {
    const { user, router } = await renderShell();
    expect(linkNames()).toEqual(['Home', 'Transactions', 'Budget', 'Bills']);
    await expectNoA11yViolations();

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await screen.findByRole('dialog', { name: 'Menu' });
    expect(linkNames('Menu')).toEqual(['Reports', 'Settings']);
    const profile = within(screen.getByRole('region', { name: 'Profile' }));
    expect(profile.getByText(verifiedUser.username)).toBeInTheDocument();
    expect(profile.getByRole('button', { name: 'English' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(profile.getByRole('button', { name: 'Log out' })).toBeEnabled();
    await user.click(nav('Menu').getByRole('link', { name: 'Settings' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('opens a day from the calendar', async () => {
    const { user } = await renderShell();

    await user.click(screen.getByRole('button', { name: 'Calendar' }));
    await user.click(await screen.findByRole('button', { name: '10 June, Recorded' }));

    const day = await screen.findByRole('dialog', { name: 'Tuesday 10 June' });
    expect(within(day).getByText('Bus')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Calendar' })).toBeNull());
  });

  it('opens the add panel from the bottom', async () => {
    const { user } = await renderShell();

    await user.click(nav().getByRole('button', { name: 'Add transaction' }));

    expect(await screen.findByRole('dialog', { name: 'Add transaction' })).toBeInTheDocument();
  });
});
