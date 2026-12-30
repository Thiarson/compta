import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { apiError, apiUrl, mockAppApi } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type { AllActivitiesResponse, CreateActivityBody } from '@compta/contracts';

const activities: AllActivitiesResponse = [
  { id: 'v1', parentId: null, name: 'Workshop', isArchived: false },
  { id: 'v2', parentId: null, name: 'Garden', isArchived: false },
  { id: 'v3', parentId: 'v2', name: 'Orchard', isArchived: false },
  { id: 'v4', parentId: null, name: 'Old shed', isArchived: true },
  { id: 'v5', parentId: null, name: 'Unused', isArchived: true },
];

async function renderActivities(initial = activities) {
  const store = { list: initial, posted: [] as CreateActivityBody[] };
  mockAppApi({
    accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }],
  });
  server.use(
    http.get(apiUrl('/activities'), () => HttpResponse.json(store.list)),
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
  await renderApp('/settings?tab=activities');
  await screen.findByRole('button', { name: 'Add activity' });
  return { store, user: userEvent.setup() };
}

const listed = () =>
  within(screen.getByRole('list', { name: 'Activities' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('Activity settings', () => {
  it('lists active activities by name, each parent followed by its children', async () => {
    await renderActivities();

    expect(listed()).toEqual(['Garden', 'Orchard', 'Workshop']);
  });

  it('offers no parent to choose until an activity exists', async () => {
    const { user, store } = await renderActivities([]);
    expect(screen.getByText('No activities yet.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add activity' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add activity' }));
    expect(dialog.queryByLabelText('Part of')).toBeNull();
    await user.type(dialog.getByLabelText('Activity name'), '  Garden ');
    await user.click(dialog.getByRole('button', { name: 'Add activity' }));

    await dialogClosed();
    expect(store.posted).toEqual([{ name: 'Garden', parentId: null }]);
    expect(listed()).toEqual(['Garden']);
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

  it('archives an activity after confirmation, with those that are part of it', async () => {
    const { user } = await renderActivities();

    await user.click(screen.getByRole('button', { name: 'Archive Garden' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Archive Garden?' }));
    await user.click(dialog.getByRole('button', { name: 'Archive' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(listed()).toEqual(['Workshop']);
  });

  it('offers a retry when the activities fail to load', async () => {
    mockAppApi({ accounts: [{ id: 'a1', name: 'Cash', openingBalance: null }] });
    server.use(http.get(apiUrl('/activities'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/settings?tab=activities');

    const retry = await screen.findByRole('button', { name: 'Try again' });
    server.use(http.get(apiUrl('/activities'), () => HttpResponse.json([])));
    await userEvent.setup().click(retry);

    expect(await screen.findByText('No activities yet.')).toBeInTheDocument();
  });
});
