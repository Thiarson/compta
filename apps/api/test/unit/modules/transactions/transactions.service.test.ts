import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTransactionsService } from '../../../../src/modules/transactions/transactions.service.js';
import { buildTransaction } from '../../../helpers/fixtures.js';

import type { AddTransactionBody } from '@compta/contracts';
import type { buildLedgerService } from '../../../../src/modules/ledger/ledger.service.js';
import type { buildTransactionsRepository } from '../../../../src/modules/transactions/transactions.repository.js';

type LedgerService = ReturnType<typeof buildLedgerService>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

const USER_ID = 'user-1';
const TRANSACTION_ID = 'transaction-1';

const newTransaction: AddTransactionBody = {
  accountId: 'account-1',
  activityId: null,
  type: 'expense',
  lines: [
    { categoryId: null, amount: 1000, description: null },
    { categoryId: 'category-1', amount: 200, description: 'Fees' },
  ],
  description: 'Groceries',
  date: '2026-01-15',
};

describe('transactions.service', () => {
  const repository = { getAllTransactionsByUserId: vi.fn() };
  const ledgerService = {
    createTransaction: vi.fn(),
    updateTransaction: vi.fn(),
    createTransfer: vi.fn(),
    updateTransfer: vi.fn(),
    deleteTransaction: vi.fn(),
  };
  const service = buildTransactionsService(
    repository as unknown as TransactionsRepository,
    ledgerService as unknown as LedgerService,
  );
  const entry = { id: TRANSACTION_ID, createdAt: new Date(), deletedAt: null };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('creates a transaction and returns it with the id and creation date of its entry', async () => {
    ledgerService.createTransaction.mockResolvedValue(entry);

    await expect(service.createTransaction(USER_ID, newTransaction)).resolves.toEqual({
      ...newTransaction,
      amount: 1200,
      id: TRANSACTION_ID,
      createdAt: entry.createdAt,
    });
    expect(ledgerService.createTransaction).toHaveBeenCalledWith(USER_ID, newTransaction);
  });

  it('updates a transaction and returns it with the id and creation date of its entry', async () => {
    ledgerService.updateTransaction.mockResolvedValue(entry);

    await expect(
      service.updateTransaction(USER_ID, TRANSACTION_ID, newTransaction),
    ).resolves.toEqual({
      ...newTransaction,
      amount: 1200,
      id: TRANSACTION_ID,
      createdAt: entry.createdAt,
    });
    expect(ledgerService.updateTransaction).toHaveBeenCalledWith(
      USER_ID,
      TRANSACTION_ID,
      newTransaction,
    );
  });

  it('returns a saved transfer as a transaction without activity', async () => {
    const transfer = {
      accountId: 'account-1',
      toAccountId: 'account-2',
      amount: 1000,
      lines: [{ categoryId: null, amount: 200, description: 'Fees' }],
      description: 'Savings',
      date: '2026-01-15',
    };
    const saved = {
      ...transfer,
      type: 'transfer',
      activityId: null,
      id: TRANSACTION_ID,
      createdAt: entry.createdAt,
    };
    ledgerService.createTransfer.mockResolvedValue(entry);
    ledgerService.updateTransfer.mockResolvedValue(entry);

    await expect(service.createTransfer(USER_ID, transfer)).resolves.toEqual(saved);
    await expect(service.updateTransfer(USER_ID, TRANSACTION_ID, transfer)).resolves.toEqual(saved);
  });

  it('deletes a transaction', async () => {
    await expect(service.deleteTransaction(USER_ID, TRANSACTION_ID)).resolves.toBeUndefined();
    expect(ledgerService.deleteTransaction).toHaveBeenCalledWith(USER_ID, TRANSACTION_ID);
  });

  it("returns the user's transactions, without the expenses paid by someone else", async () => {
    const transaction = buildTransaction();
    const paidForMe = buildTransaction({ accountId: null });
    repository.getAllTransactionsByUserId.mockResolvedValue([transaction, paidForMe]);

    await expect(service.getAllUserTransactions(USER_ID)).resolves.toEqual([
      { ...transaction, lines: [{ categoryId: null, amount: 1000, description: null }] },
    ]);
    expect(repository.getAllTransactionsByUserId).toHaveBeenCalledWith(USER_ID);
  });

  it('groups the lines of a transaction, but not a repayment with its interest', async () => {
    const main = buildTransaction({ amount: 1000 });
    const fees = { ...main, amount: 200, categoryId: 'category-1', lineDescription: 'Fees' };
    const debt = buildTransaction({ type: 'debt', amount: -80, debtId: 'debt-1' });
    const interest = { ...debt, type: 'expense' as const, amount: 20 };
    repository.getAllTransactionsByUserId.mockResolvedValue([main, fees, debt, interest]);

    await expect(service.getAllUserTransactions(USER_ID)).resolves.toMatchObject([
      {
        id: main.id,
        amount: 1200,
        lines: [
          { categoryId: null, amount: 1000, description: null },
          { categoryId: 'category-1', amount: 200, description: 'Fees' },
        ],
      },
      { id: debt.id, type: 'debt', amount: -80, lines: [] },
      { id: debt.id, type: 'expense', amount: 20, lines: [{ amount: 20 }] },
    ]);
  });
});
