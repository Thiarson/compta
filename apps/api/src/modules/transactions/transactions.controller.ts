import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildTransactionsService } from './transactions.service.js';
import type {
  AddTransactionBody,
  AddTransactionResponse,
  AddTransferBody,
  AllTransactionResponse,
  DeleteTransactionParams,
  DeleteTransactionResponse,
  UpdateTransactionBody,
  UpdateTransactionParams,
  UpdateTransactionResponse,
  UpdateTransferBody,
  UpdateTransferParams,
} from '@compta/contracts';

type TransactionService = ReturnType<typeof buildTransactionsService>;
type TransactionRow = Omit<
  AllTransactionResponse[number],
  'createdAt' | 'toAccountId' | 'isTransferFee' | 'debtId'
> & {
  toAccountId?: string | null;
  isTransferFee?: boolean;
  debtId?: string | null;
  createdAt: Date;
};

export interface AllTransactionsRoute {
  Reply: AllTransactionResponse;
}

export interface AddTransactionRoute {
  Body: AddTransactionBody;
  Reply: AddTransactionResponse;
}

export interface UpdateTransactionRoute {
  Params: UpdateTransactionParams;
  Body: UpdateTransactionBody;
  Reply: UpdateTransactionResponse;
}

export interface DeleteTransactionRoute {
  Params: DeleteTransactionParams;
  Reply: DeleteTransactionResponse;
}

export interface AddTransferRoute {
  Body: AddTransferBody;
  Reply: AddTransactionResponse;
}

export interface UpdateTransferRoute {
  Params: UpdateTransferParams;
  Body: UpdateTransferBody;
  Reply: UpdateTransactionResponse;
}

function toTransactionResponse(transaction: TransactionRow) {
  return {
    id: transaction.id,
    accountId: transaction.accountId,
    toAccountId: transaction.toAccountId ?? undefined,
    isTransferFee: transaction.isTransferFee || undefined,
    debtId: transaction.debtId ?? undefined,
    activityId: transaction.activityId,
    type: transaction.type,
    lines: transaction.lines,
    amount: transaction.amount,
    description: transaction.description,
    date: transaction.date,
    createdAt: transaction.createdAt.toISOString(),
  };
}

export function buildTransactionsController(transactionsService: TransactionService) {
  return {
    async allTransactions(
      request: FastifyRequest<AllTransactionsRoute>,
      reply: FastifyReply<AllTransactionsRoute>,
    ) {
      const userId = getUserId(request);
      const transactions = await transactionsService.getAllUserTransactions(userId);

      return reply.send(transactions.map(toTransactionResponse));
    },

    async addTransaction(
      request: FastifyRequest<AddTransactionRoute>,
      reply: FastifyReply<AddTransactionRoute>,
    ) {
      const userId = getUserId(request);
      const { accountId, activityId, type, lines, description, date } = request.body;

      const transaction = await transactionsService.createTransaction(userId, {
        accountId,
        activityId,
        type,
        lines,
        description,
        date,
      });

      return reply.code(201).send(toTransactionResponse(transaction));
    },

    async updateTransaction(
      request: FastifyRequest<UpdateTransactionRoute>,
      reply: FastifyReply<UpdateTransactionRoute>,
    ) {
      const userId = getUserId(request);
      const { accountId, activityId, type, lines, description, date } = request.body;

      const transaction = await transactionsService.updateTransaction(userId, request.params.id, {
        accountId,
        activityId,
        type,
        lines,
        description,
        date,
      });

      return reply.code(200).send(toTransactionResponse(transaction));
    },

    async addTransfer(
      request: FastifyRequest<AddTransferRoute>,
      reply: FastifyReply<AddTransferRoute>,
    ) {
      const userId = getUserId(request);
      const { accountId, toAccountId, amount, lines, description, date } = request.body;

      const transfer = await transactionsService.createTransfer(userId, {
        accountId,
        toAccountId,
        amount,
        lines,
        description,
        date,
      });

      return reply.code(201).send(toTransactionResponse(transfer));
    },

    async updateTransfer(
      request: FastifyRequest<UpdateTransferRoute>,
      reply: FastifyReply<UpdateTransferRoute>,
    ) {
      const userId = getUserId(request);
      const { accountId, toAccountId, amount, lines, description, date } = request.body;

      const transfer = await transactionsService.updateTransfer(userId, request.params.id, {
        accountId,
        toAccountId,
        amount,
        lines,
        description,
        date,
      });

      return reply.code(200).send(toTransactionResponse(transfer));
    },

    async deleteTransaction(
      request: FastifyRequest<DeleteTransactionRoute>,
      reply: FastifyReply<DeleteTransactionRoute>,
    ) {
      const userId = getUserId(request);

      await transactionsService.deleteTransaction(userId, request.params.id);

      return reply.code(204).send();
    },
  };
}
