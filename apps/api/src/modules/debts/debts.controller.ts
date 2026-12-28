import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildDebtsService } from './debts.service.js';
import type {
  AllDebtsResponse,
  CreateDebtResponse,
  CreateLoanBody,
  CreatePaidForMeBody,
  DeleteDebtParams,
  DeleteDebtResponse,
  DeleteRepaymentParams,
  DeleteRepaymentResponse,
  RepayDebtBody,
  RepayDebtParams,
  RepayDebtResponse,
  UpdateDebtBody,
  UpdateDebtParams,
  UpdateDebtResponse,
} from '@compta/contracts';

type DebtsService = ReturnType<typeof buildDebtsService>;

export interface AllDebtsRoute {
  Reply: AllDebtsResponse;
}

export interface CreateLoanRoute {
  Body: CreateLoanBody;
  Reply: CreateDebtResponse;
}

export interface CreatePaidForMeRoute {
  Body: CreatePaidForMeBody;
  Reply: CreateDebtResponse;
}

export interface UpdateDebtRoute {
  Params: UpdateDebtParams;
  Body: UpdateDebtBody;
  Reply: UpdateDebtResponse;
}

export interface DeleteDebtRoute {
  Params: DeleteDebtParams;
  Reply: DeleteDebtResponse;
}

export interface RepayDebtRoute {
  Params: RepayDebtParams;
  Body: RepayDebtBody;
  Reply: RepayDebtResponse;
}

export interface DeleteRepaymentRoute {
  Params: DeleteRepaymentParams;
  Reply: DeleteRepaymentResponse;
}

export function buildDebtsController(debtsService: DebtsService) {
  return {
    async allDebts(request: FastifyRequest<AllDebtsRoute>, reply: FastifyReply<AllDebtsRoute>) {
      const debts = await debtsService.getAllUserDebts(getUserId(request));

      return reply.send(debts);
    },

    async createLoan(
      request: FastifyRequest<CreateLoanRoute>,
      reply: FastifyReply<CreateLoanRoute>,
    ) {
      const debt = await debtsService.createLoan(getUserId(request), request.body);

      return reply.code(201).send(debt);
    },

    async createPaidForMe(
      request: FastifyRequest<CreatePaidForMeRoute>,
      reply: FastifyReply<CreatePaidForMeRoute>,
    ) {
      const debt = await debtsService.createPaidForMe(getUserId(request), request.body);

      return reply.code(201).send(debt);
    },

    async updateDebt(
      request: FastifyRequest<UpdateDebtRoute>,
      reply: FastifyReply<UpdateDebtRoute>,
    ) {
      await debtsService.updateDebt(getUserId(request), request.params.id, request.body);

      return reply.code(204).send();
    },

    async deleteDebt(
      request: FastifyRequest<DeleteDebtRoute>,
      reply: FastifyReply<DeleteDebtRoute>,
    ) {
      await debtsService.deleteDebt(getUserId(request), request.params.id);

      return reply.code(204).send();
    },

    async repay(request: FastifyRequest<RepayDebtRoute>, reply: FastifyReply<RepayDebtRoute>) {
      await debtsService.repay(getUserId(request), request.params.id, request.body);

      return reply.code(204).send();
    },

    async deleteRepayment(
      request: FastifyRequest<DeleteRepaymentRoute>,
      reply: FastifyReply<DeleteRepaymentRoute>,
    ) {
      const { id, repaymentId } = request.params;
      await debtsService.deleteRepayment(getUserId(request), id, repaymentId);

      return reply.code(204).send();
    },
  };
}
