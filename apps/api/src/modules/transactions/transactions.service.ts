import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildTransactionsRepository } from './transactions.repository.js';
import type {
  AddTransactionBody,
  AddTransferBody,
  TransactionLine,
  UpdateTransactionBody,
  UpdateTransferBody,
} from '@compta/contracts';

type LedgerService = ReturnType<typeof buildLedgerService>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

type TransactionRow = Awaited<
  ReturnType<TransactionsRepository['getAllTransactionsByUserId']>
>[number];

function isInAccount(row: TransactionRow): row is TransactionRow & { accountId: string } {
  return row.accountId !== null;
}

const transferFields = { type: 'transfer', activityId: null } as const;

/** A repayment and its interest, or a transfer and its fees, have the same id but stay apart. */
function groupLines(rows: (TransactionRow & { accountId: string })[]) {
  const transactions = new Map<string, (typeof rows)[number] & { lines: TransactionLine[] }>();

  for (const row of rows) {
    const key = `${row.id}-${row.type}`;
    const { categoryId, amount, lineDescription: description } = row;
    const isIncomeOrExpense = row.type === 'income' || row.type === 'expense';
    const lines = isIncomeOrExpense ? [{ categoryId, amount, description }] : [];

    const transaction = transactions.get(key);
    if (transaction) {
      transaction.amount += amount;
      transaction.lines.push(...lines);
    } else {
      transactions.set(key, { ...row, lines });
    }
    if (row.isTransferFee) transactions.get(`${row.id}-transfer`)?.lines.push(...lines);
  }
  return [...transactions.values()];
}

const totalOf = ({ lines }: AddTransactionBody) =>
  lines.reduce((total, { amount }) => total + amount, 0);

export function buildTransactionsService(
  transactionsRepository: TransactionsRepository,
  ledgerService: LedgerService,
) {
  return {
    async getAllUserTransactions(userId: string) {
      const rows = await transactionsRepository.getAllTransactionsByUserId(userId);

      return groupLines(rows.filter(isInAccount));
    },

    async createTransaction(userId: string, data: AddTransactionBody) {
      const { id, createdAt } = await ledgerService.createTransaction(userId, data);

      return { ...data, amount: totalOf(data), id, createdAt };
    },

    async updateTransaction(userId: string, transactionId: string, data: UpdateTransactionBody) {
      const { id, createdAt } = await ledgerService.updateTransaction(userId, transactionId, data);

      return { ...data, amount: totalOf(data), id, createdAt };
    },

    async createTransfer(userId: string, data: AddTransferBody) {
      const { id, createdAt } = await ledgerService.createTransfer(userId, data);

      return { ...data, ...transferFields, id, createdAt };
    },

    async updateTransfer(userId: string, transferId: string, data: UpdateTransferBody) {
      const { id, createdAt } = await ledgerService.updateTransfer(userId, transferId, data);

      return { ...data, ...transferFields, id, createdAt };
    },

    async deleteTransaction(userId: string, transactionId: string) {
      await ledgerService.deleteTransaction(userId, transactionId);
    },
  };
}
