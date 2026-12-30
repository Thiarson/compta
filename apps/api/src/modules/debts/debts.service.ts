import { BadRequestError, ConflictError, NotFoundError } from '../../utils/http-error.js';

import type { Database, DbTransaction } from '@compta/db';
import type {
  CreateLoanBody,
  CreatePaidForMeBody,
  RepayDebtBody,
  UpdateDebtBody,
} from '@compta/contracts';
import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildDebtsRepository } from './debts.repository.js';

type LedgerService = ReturnType<typeof buildLedgerService>;
type DebtsRepository = ReturnType<typeof buildDebtsRepository>;

const notFound = () => new NotFoundError('Debt not found', 'DEBT_NOT_FOUND');

export function buildDebtsService(
  db: Database['db'],
  debtsRepository: DebtsRepository,
  ledgerService: LedgerService,
) {
  async function getDebt(userId: string, debtId: string, tx: DbTransaction) {
    return { ...(await debtsRepository.getOne(debtId, userId, tx)), repayments: [] };
  }

  return {
    async getAllUserDebts(userId: string) {
      const [debts, repayments] = await Promise.all([
        debtsRepository.getAllByUserId(userId),
        debtsRepository.getRepaymentsByUserId(userId),
      ]);

      return debts.map((debt) => ({
        ...debt,
        repayments: repayments.filter(({ debtId }) => debtId === debt.id),
      }));
    },

    async createLoan(userId: string, data: CreateLoanBody) {
      return await db.transaction(async (tx) => {
        const type = data.kind === 'lent' ? 'asset' : 'liability';
        const debtId = await debtsRepository.create(userId, type, data, tx);
        await ledgerService.createLoan(userId, debtId, data, tx);

        return await getDebt(userId, debtId, tx);
      });
    },

    async createPaidForMe(userId: string, data: CreatePaidForMeBody) {
      return await db.transaction(async (tx) => {
        const debtId = await debtsRepository.create(userId, 'liability', data, tx);
        await ledgerService.createExpensePaidForMe(userId, debtId, data, tx);

        return await getDebt(userId, debtId, tx);
      });
    },

    async updateDebt(userId: string, debtId: string, data: UpdateDebtBody) {
      await db.transaction(async (tx) => {
        if (!(await debtsRepository.lock(debtId, userId, tx))) throw notFound();

        const debt = await debtsRepository.getOne(debtId, userId, tx);
        if (data.amount !== debt.amount || data.date !== debt.date) {
          const repaid = debt.amount - (await debtsRepository.getRemaining(debtId, tx));
          if (data.amount < repaid) {
            throw new ConflictError('This is less than what was repaid', 'DEBT_AMOUNT_TOO_LOW');
          }
          await ledgerService.changeDebtEntry(userId, debt, data, tx);
        }

        await debtsRepository.update(debtId, userId, data, tx);
      });
    },

    async deleteDebt(userId: string, debtId: string) {
      await db.transaction(async (tx) => {
        const deleted = await debtsRepository.softDelete(debtId, userId, tx);
        if (!deleted) throw notFound();

        await ledgerService.deleteDebtEntries(userId, debtId, tx);
      });
    },

    async repay(userId: string, debtId: string, data: RepayDebtBody) {
      if (data.interest >= data.amount) {
        throw new BadRequestError(
          'The interest must be less than the amount paid',
          'INTEREST_TOO_HIGH',
        );
      }

      await db.transaction(async (tx) => {
        if (!(await debtsRepository.lock(debtId, userId, tx))) throw notFound();

        const remaining = await debtsRepository.getRemaining(debtId, tx);
        if (data.amount - data.interest > remaining) {
          throw new ConflictError('This is more than what is left to repay', 'DEBT_OVERPAID');
        }

        const debt = await debtsRepository.getOne(debtId, userId, tx);
        await ledgerService.createRepayment(userId, debt, data, tx);
      });
    },

    async deleteRepayment(userId: string, debtId: string, repaymentId: string) {
      await ledgerService.deleteRepayment(userId, debtId, repaymentId);
    },
  };
}
