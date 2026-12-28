import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildAccountsService } from './accounts.service.js';
import type {
  AllAccountsResponse,
  CreateAccountBody,
  CreateAccountResponse,
  DeleteAccountParams,
  DeleteAccountResponse,
  UpdateAccountBody,
  UpdateAccountParams,
  UpdateAccountResponse,
} from '@compta/contracts';

type AccountsService = ReturnType<typeof buildAccountsService>;

export interface AllAccountsRoute {
  Reply: AllAccountsResponse;
}

export interface CreateAccountRoute {
  Body: CreateAccountBody;
  Reply: CreateAccountResponse;
}

export interface UpdateAccountRoute {
  Params: UpdateAccountParams;
  Body: UpdateAccountBody;
  Reply: UpdateAccountResponse;
}

export interface DeleteAccountRoute {
  Params: DeleteAccountParams;
  Reply: DeleteAccountResponse;
}

export function buildAccountsController(accountsService: AccountsService) {
  return {
    async allAccounts(
      request: FastifyRequest<AllAccountsRoute>,
      reply: FastifyReply<AllAccountsRoute>,
    ) {
      const userId = getUserId(request);

      const accounts = await accountsService.getAllUserAccounts(userId);

      return reply.send(accounts);
    },

    async createAccount(
      request: FastifyRequest<CreateAccountRoute>,
      reply: FastifyReply<CreateAccountRoute>,
    ) {
      const userId = getUserId(request);
      const { name, openingBalance } = request.body;

      const newAccount = await accountsService.createNewAccount(userId, { name, openingBalance });

      return reply.code(201).send(newAccount);
    },

    async updateAccount(
      request: FastifyRequest<UpdateAccountRoute>,
      reply: FastifyReply<UpdateAccountRoute>,
    ) {
      const userId = getUserId(request);
      const { name, openingBalance } = request.body;

      const account = await accountsService.updateAccount(userId, request.params.id, {
        name,
        openingBalance,
      });

      return reply.code(200).send(account);
    },

    async deleteAccount(
      request: FastifyRequest<DeleteAccountRoute>,
      reply: FastifyReply<DeleteAccountRoute>,
    ) {
      const userId = getUserId(request);

      await accountsService.deleteAccount(userId, request.params.id);

      return reply.code(204).send();
    },
  };
}
