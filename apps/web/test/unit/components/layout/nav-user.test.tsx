import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import {
  apiError,
  apiUrl,
  createGate,
  mockDashboardApi,
  verifiedUser,
} from '@test/helpers/handlers';
import { mockDownloads } from '@test/helpers/downloads';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

describe('NavUser', () => {
  it('shows who is signed in', async () => {
    mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    await renderApp('/accounts/a1');

    expect(await screen.findByText(verifiedUser.username)).toBeInTheDocument();
    expect(screen.getByText(verifiedUser.email)).toBeInTheDocument();
    expect(screen.getByText('J')).toBeInTheDocument();
  });

  async function chooseExport() {
    mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    await renderApp('/accounts/a1');
    const user = userEvent.setup();
    const trigger = await screen.findByRole('button', { name: new RegExp(verifiedUser.email) });
    return async () => {
      await user.click(trigger);
      await user.click(await screen.findByRole('menuitem', { name: 'Export' }));
    };
  }

  it('exports from the menu, showing progress until the file is saved', async () => {
    const { saved } = mockDownloads();
    const gate = createGate();
    const exportWorkbook = await chooseExport();
    server.use(
      http.get(apiUrl('/export'), async () => {
        await gate.opened;
        return new HttpResponse('workbook');
      }),
    );

    await exportWorkbook();

    expect(await screen.findByText('Preparing export…')).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText('Export downloaded')).toBeInTheDocument();
    expect(saved).toHaveLength(1);
  });

  it('explains why the export failed', async () => {
    const { saved } = mockDownloads();
    const exportWorkbook = await chooseExport();
    server.use(
      http.get(apiUrl('/export'), () => apiError(429, 'TOO_MANY_REQUESTS', 'Too many exports')),
    );

    await exportWorkbook();

    expect(
      await screen.findByText('Too many requests. Please try again later.'),
    ).toBeInTheDocument();
    expect(saved).toEqual([]);
  });

  it('logs out from the menu and goes to /login', async () => {
    mockDashboardApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    server.use(http.post(apiUrl('/auth/logout'), () => new HttpResponse(null, { status: 204 })));
    const { router } = await renderApp('/accounts/a1');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: new RegExp(verifiedUser.email) }));
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitem', { name: 'Log out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByText('Signed out')).toBeInTheDocument();
  });
});
