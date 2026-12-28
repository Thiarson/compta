import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildBudgetsService } from './budgets.service.js';
import type {
  BudgetQuery,
  BudgetResponse,
  BudgetSuggestionsQuery,
  BudgetSuggestionsResponse,
  MonthExpensesQuery,
  MonthExpensesResponse,
  SaveBudgetBody,
  SaveBudgetParams,
  SaveBudgetResponse,
} from '@compta/contracts';

type BudgetsService = ReturnType<typeof buildBudgetsService>;

export interface BudgetRoute {
  Querystring: BudgetQuery;
  Reply: BudgetResponse;
}

export interface SaveBudgetRoute {
  Params: SaveBudgetParams;
  Body: SaveBudgetBody;
  Reply: SaveBudgetResponse;
}

export interface BudgetSuggestionsRoute {
  Querystring: BudgetSuggestionsQuery;
  Reply: BudgetSuggestionsResponse;
}

export interface MonthExpensesRoute {
  Querystring: MonthExpensesQuery;
  Reply: MonthExpensesResponse;
}

export function buildBudgetsController(budgetsService: BudgetsService) {
  return {
    async budget(request: FastifyRequest<BudgetRoute>, reply: FastifyReply<BudgetRoute>) {
      const userId = getUserId(request);

      const budget = await budgetsService.getBudget(userId, request.query.month);

      return reply.send(budget);
    },

    async saveBudget(
      request: FastifyRequest<SaveBudgetRoute>,
      reply: FastifyReply<SaveBudgetRoute>,
    ) {
      const userId = getUserId(request);

      await budgetsService.saveBudget(userId, request.params.month, request.body);

      return reply.code(204).send();
    },

    async suggestions(
      request: FastifyRequest<BudgetSuggestionsRoute>,
      reply: FastifyReply<BudgetSuggestionsRoute>,
    ) {
      const userId = getUserId(request);

      const suggestions = await budgetsService.getSuggestions(userId, request.query.month);

      return reply.send(suggestions);
    },

    async monthExpenses(
      request: FastifyRequest<MonthExpensesRoute>,
      reply: FastifyReply<MonthExpensesRoute>,
    ) {
      const userId = getUserId(request);

      const expenses = await budgetsService.getExpenses(userId, request.query.month);

      return reply.send(expenses);
    },
  };
}
