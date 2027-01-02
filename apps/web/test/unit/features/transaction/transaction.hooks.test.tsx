import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mockDownloads } from '@test/helpers/downloads';
import { renderHookWithProviders } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import {
  useCreateTransaction,
  useDeleteTransaction,
  useExportWorkbook,
  useTransactions,
  useUpdateTransaction,
} from '@/features/transaction/transaction.hooks';

import type { AddTransactionBody, AllTransactionResponse } from '@compta/contracts';

const url = (path: string) => `http://api.test/api/v1${path}`;

const transaction = {
  id: 't1',
  accountId: 'a1',
  lines: [{ categoryId: null, amount: 5000, description: null }],
  activityId: null,
  type: 'income' as const,
  amount: 5000,
  description: 'Salary',
  date: '2025-06-01',
  createdAt: '2025-06-01T08:00:00.000Z',
} satisfies AllTransactionResponse[number];

const newTransaction = {
  accountId: 'a1',
  lines: [{ categoryId: null, amount: 5000, description: null }],
  activityId: null,
  type: 'income' as const,
  description: 'Salary',
  date: '2025-06-01',
} satisfies AddTransactionBody;

function mockTransactionList(initial: (typeof transaction)[]) {
  const state = { list: initial, fetches: 0 };
  server.use(
    http.get(url('/transactions'), () => {
      state.fetches++;
      return HttpResponse.json(state.list);
    }),
  );
  return state;
}

const serverError = () =>
  HttpResponse.json({ statusCode: 500, code: 'INTERNAL', message: 'Oops' }, { status: 500 });

describe('useCreateTransaction', () => {
  it('posts the transaction, then refreshes the list before resolving', async () => {
    const transactions = mockTransactionList([]);
    server.use(
      http.post(url('/transactions'), async ({ request }) => {
        expect(await request.json()).toEqual(newTransaction);
        transactions.list = [transaction];
        return HttpResponse.json(transaction, { status: 201 });
      }),
    );
    const { result } = renderHookWithProviders(() => ({
      list: useTransactions(),
      create: useCreateTransaction(),
    }));
    await waitFor(() => expect(result.current.list.data).toEqual([]));

    await act(() => result.current.create.mutateAsync(newTransaction));

    // mutateAsync only resolves once the invalidated list has been refetched
    expect(transactions.fetches).toBe(2);
    await waitFor(() => expect(result.current.list.data).toEqual([transaction]));
  });

  it('does not refresh the list when the request fails', async () => {
    const transactions = mockTransactionList([]);
    server.use(http.post(url('/transactions'), serverError));
    const { result } = renderHookWithProviders(() => ({
      list: useTransactions(),
      create: useCreateTransaction(),
    }));
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.create.mutateAsync(newTransaction).catch(() => {}));

    await waitFor(() => expect(result.current.create.isError).toBe(true));
    expect(transactions.fetches).toBe(1);
  });
});

describe('useUpdateTransaction', () => {
  const body = { ...newTransaction, amount: 6000 };

  it('puts the changes, then refreshes the list before resolving', async () => {
    const updated = { ...transaction, amount: 6000 };
    const transactions = mockTransactionList([transaction]);
    server.use(
      http.put(url('/transactions/t1'), async ({ request }) => {
        expect(await request.json()).toEqual(body);
        transactions.list = [updated as unknown as typeof transaction];
        return HttpResponse.json(updated);
      }),
    );
    const { result } = renderHookWithProviders(() => ({
      list: useTransactions(),
      update: useUpdateTransaction(),
    }));
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));

    await act(() => result.current.update.mutateAsync({ id: 't1', body }));

    expect(transactions.fetches).toBe(2);
    await waitFor(() => expect(result.current.list.data).toEqual([updated]));
  });

  it('does not refresh the list when the request fails', async () => {
    const transactions = mockTransactionList([transaction]);
    server.use(http.put(url('/transactions/t1'), serverError));
    const { result } = renderHookWithProviders(() => ({
      list: useTransactions(),
      update: useUpdateTransaction(),
    }));
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.update.mutateAsync({ id: 't1', body }).catch(() => {}));

    await waitFor(() => expect(result.current.update.isError).toBe(true));
    expect(transactions.fetches).toBe(1);
  });
});

describe('useDeleteTransaction', () => {
  it('deletes the transaction, then refreshes the list', async () => {
    const transactions = mockTransactionList([transaction]);
    server.use(
      http.delete(url('/transactions/t1'), () => {
        transactions.list = [];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { result } = renderHookWithProviders(() => ({
      list: useTransactions(),
      remove: useDeleteTransaction(),
    }));
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));

    await act(() => result.current.remove.mutateAsync('t1'));

    expect(transactions.fetches).toBe(2);
    await waitFor(() => expect(result.current.list.data).toEqual([]));
  });

  it('does not refresh the list when the request fails', async () => {
    const transactions = mockTransactionList([transaction]);
    server.use(http.delete(url('/transactions/t1'), serverError));
    const { result } = renderHookWithProviders(() => ({
      list: useTransactions(),
      remove: useDeleteTransaction(),
    }));
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    await act(() => result.current.remove.mutateAsync('t1').catch(() => {}));

    await waitFor(() => expect(result.current.remove.isError).toBe(true));
    expect(transactions.fetches).toBe(1);
  });
});

describe('useExportWorkbook', () => {
  afterEach(() => vi.useRealTimers());

  it("downloads the workbook, named after today's date", async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
    const { saved, createObjectURL } = mockDownloads();
    server.use(http.get(url('/export'), () => new HttpResponse('workbook')));
    const { result } = renderHookWithProviders(() => useExportWorkbook());

    await act(() => result.current.mutateAsync());

    expect(saved.map((download) => download.filename)).toEqual(['compta-2025-06-15.xlsx']);
    await expect(createObjectURL.mock.calls[0][0].text()).resolves.toBe('workbook');
  });

  it('downloads nothing when the request fails', async () => {
    const { saved } = mockDownloads();
    server.use(http.get(url('/export'), serverError));
    const { result } = renderHookWithProviders(() => useExportWorkbook());

    await act(() => result.current.mutateAsync().catch(() => {}));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(saved).toEqual([]);
  });
});
