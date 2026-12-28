import {
  budgetQuerySchema,
  budgetResponseSchema,
  budgetSuggestionsQuerySchema,
  budgetSuggestionsResponseSchema,
  monthExpensesQuerySchema,
  monthExpensesResponseSchema,
  saveBudgetBodySchema,
  saveBudgetParamsSchema,
  saveBudgetResponseSchema,
} from '@compta/contracts';
import { buildBudgetsController } from './budgets.controller.js';
import { buildBudgetsRepository } from './budgets.repository.js';
import { buildBudgetsService } from './budgets.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  BudgetRoute,
  BudgetSuggestionsRoute,
  MonthExpensesRoute,
  SaveBudgetRoute,
} from './budgets.controller.js';

const budgetsRoute: FastifyPluginAsyncTypebox = async (app) => {
  const budgetsRepository = buildBudgetsRepository(app.db);
  const budgetsService = buildBudgetsService(app.db, budgetsRepository);
  const budgetsController = buildBudgetsController(budgetsService);

  app.get<BudgetRoute>(
    '/',
    {
      schema: { querystring: budgetQuerySchema, response: budgetResponseSchema },
      preHandler: [app.authenticate],
    },
    budgetsController.budget,
  );

  app.put<SaveBudgetRoute>(
    '/:month',
    {
      schema: {
        params: saveBudgetParamsSchema,
        body: saveBudgetBodySchema,
        response: saveBudgetResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    budgetsController.saveBudget,
  );

  app.get<BudgetSuggestionsRoute>(
    '/suggestions',
    {
      schema: {
        querystring: budgetSuggestionsQuerySchema,
        response: budgetSuggestionsResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    budgetsController.suggestions,
  );

  app.get<MonthExpensesRoute>(
    '/expenses',
    {
      schema: { querystring: monthExpensesQuerySchema, response: monthExpensesResponseSchema },
      preHandler: [app.authenticate],
    },
    budgetsController.monthExpenses,
  );
};

export default budgetsRoute;
