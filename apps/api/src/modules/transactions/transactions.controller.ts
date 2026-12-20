import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildTransactionsService } from './transactions.service.js';
import type {
  AddTransactionBody,
  AddTransactionResponse,
  AllTransactionResponse,
  DeleteTransactionParams,
  DeleteTransactionResponse,
  UpdateTransactionBody,
  UpdateTransactionParams,
  UpdateTransactionResponse,
} from '@compta/contracts';

type TransactionService = ReturnType<typeof buildTransactionsService>;
type TransactionRow = Awaited<ReturnType<TransactionService['createTransaction']>>;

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

function toTransactionResponse(transaction: TransactionRow) {
  return {
    id: transaction.id,
    accountId: transaction.accountId,
    type: transaction.type,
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
      const { sub: userId } = request.accessTokenPayload!;
      const transactions = await transactionsService.getAllUserTransactions(userId);

      return reply.send(transactions.map(toTransactionResponse));
    },

    async addTransaction(
      request: FastifyRequest<AddTransactionRoute>,
      reply: FastifyReply<AddTransactionRoute>,
    ) {
      const { sub: userId } = request.accessTokenPayload!;
      const { accountId, type, amount, description, date } = request.body;

      const transaction = await transactionsService.createTransaction(userId, {
        accountId,
        type,
        amount,
        description,
        date,
      });

      return reply.code(201).send(toTransactionResponse(transaction));
    },

    async updateTransaction(
      request: FastifyRequest<UpdateTransactionRoute>,
      reply: FastifyReply<UpdateTransactionRoute>,
    ) {
      const { sub: userId } = request.accessTokenPayload!;
      const { accountId, type, amount, description, date } = request.body;

      const transaction = await transactionsService.updateTransaction(userId, request.params.id, {
        accountId,
        type,
        amount,
        description,
        date,
      });

      return reply.code(200).send(toTransactionResponse(transaction));
    },

    async deleteTransaction(
      request: FastifyRequest<DeleteTransactionRoute>,
      reply: FastifyReply<DeleteTransactionRoute>,
    ) {
      const { sub: userId } = request.accessTokenPayload!;

      await transactionsService.deleteTransaction(userId, request.params.id);

      return reply.code(204).send();
    },
  };
}
