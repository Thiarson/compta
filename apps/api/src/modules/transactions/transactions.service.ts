import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildTransactionsRepository } from './transactions.repository.js';
import type {
  AddTransactionBody,
  AddTransferBody,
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

const transferFields = { type: 'transfer', categoryId: null, activityId: null } as const;

export function buildTransactionsService(
  transactionsRepository: TransactionsRepository,
  ledgerService: LedgerService,
) {
  return {
    async getAllUserTransactions(userId: string) {
      const rows = await transactionsRepository.getAllTransactionsByUserId(userId);

      return rows.filter(isInAccount);
    },

    async createTransaction(userId: string, data: AddTransactionBody) {
      const { id, createdAt } = await ledgerService.createTransaction(userId, data);

      return { ...data, id, createdAt };
    },

    async updateTransaction(userId: string, transactionId: string, data: UpdateTransactionBody) {
      const { id, createdAt } = await ledgerService.updateTransaction(userId, transactionId, data);

      return { ...data, id, createdAt };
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
