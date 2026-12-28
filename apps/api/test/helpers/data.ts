import { API, call } from './api.js';

import type {
  AddTransferBody,
  AllAccountsResponse,
  AllActivitiesResponse,
  AllCategoriesResponse,
  AllScheduledPaymentsResponse,
  AllTransactionResponse,
  AllDebtsResponse,
  AllProjectsResponse,
  CreateLoanBody,
  CreatePaidForMeBody,
  CreateProjectBody,
  CreateScheduledPaymentBody,
  OpeningBalance,
  RepayDebtBody,
} from '@compta/contracts';
import type { TestApp } from './app.js';

type Headers = Record<string, string>;

export async function listAccounts(app: TestApp, headers: Headers) {
  const res = await call(app, { method: 'GET', url: `${API}/accounts`, headers });
  return res.json() as AllAccountsResponse;
}

export async function createAccount(
  app: TestApp,
  headers: Headers,
  name = 'Savings',
  openingBalance: OpeningBalance = null,
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/accounts`,
    headers,
    payload: { name, openingBalance },
  });
  if (res.statusCode !== 201) {
    throw new Error(`createAccount failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllAccountsResponse[number];
}

export async function createCategory(
  app: TestApp,
  headers: Headers,
  overrides: { name?: string; type?: 'income' | 'expense' } = {},
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/categories`,
    headers,
    payload: { name: 'Food', type: 'expense', ...overrides },
  });
  if (res.statusCode !== 201) {
    throw new Error(`createCategory failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllCategoriesResponse[number];
}

export async function createActivity(
  app: TestApp,
  headers: Headers,
  overrides: { name?: string; parentId?: string | null } = {},
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/activities`,
    headers,
    payload: { name: 'Garden', parentId: null, ...overrides },
  });
  if (res.statusCode !== 201) {
    throw new Error(`createActivity failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllActivitiesResponse[number];
}

export function buildTransactionPayload(
  accountId: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    accountId,
    categoryId: null,
    activityId: null,
    type: 'expense',
    amount: 1500,
    description: 'Groceries',
    date: '2026-01-15',
    ...overrides,
  };
}

export async function createTransaction(
  app: TestApp,
  headers: Headers,
  accountId: string,
  overrides: Record<string, unknown> = {},
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/transactions`,
    headers,
    payload: buildTransactionPayload(accountId, overrides),
  });
  if (res.statusCode !== 201) {
    throw new Error(`createTransaction failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as {
    id: string;
    accountId: string;
    categoryId: string | null;
    activityId: string | null;
    amount: number;
    date: string;
  };
}

export function buildTransferPayload(
  accountId: string,
  toAccountId: string,
  overrides: Partial<AddTransferBody> = {},
): AddTransferBody {
  return {
    accountId,
    toAccountId,
    amount: 1500,
    description: 'Savings',
    date: '2026-01-15',
    ...overrides,
  };
}

export async function createTransfer(
  app: TestApp,
  headers: Headers,
  accountId: string,
  toAccountId: string,
  overrides: Partial<AddTransferBody> = {},
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/transactions/transfers`,
    headers,
    payload: buildTransferPayload(accountId, toAccountId, overrides),
  });
  if (res.statusCode !== 201) {
    throw new Error(`createTransfer failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllTransactionResponse[number];
}

export function buildScheduledPaymentPayload(
  overrides: Partial<CreateScheduledPaymentBody> = {},
): CreateScheduledPaymentBody {
  return {
    name: 'Internet',
    amount: 95_000,
    isApproximate: false,
    repeat: 'monthly',
    dueDate: '2026-01-31',
    categoryId: null,
    activityId: null,
    ...overrides,
  };
}

export async function createScheduledPayment(
  app: TestApp,
  headers: Headers,
  overrides: Partial<CreateScheduledPaymentBody> = {},
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/scheduled-payments`,
    headers,
    payload: buildScheduledPaymentPayload(overrides),
  });
  if (res.statusCode !== 201) {
    throw new Error(`createScheduledPayment failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllScheduledPaymentsResponse[number];
}

export function buildLoanPayload(
  accountId: string | null,
  overrides: Partial<CreateLoanBody> = {},
): CreateLoanBody {
  return {
    kind: 'borrowed',
    name: 'Rakoto',
    accountId,
    activityId: null,
    amount: 1000,
    date: '2026-01-15',
    dueDate: null,
    note: null,
    ...overrides,
  };
}

export function buildPaidForMePayload(
  overrides: Partial<CreatePaidForMeBody> = {},
): CreatePaidForMeBody {
  return {
    name: 'Rakoto',
    categoryId: null,
    activityId: null,
    amount: 1000,
    date: '2026-01-15',
    dueDate: null,
    note: null,
    ...overrides,
  };
}

export function buildRepaymentPayload(
  accountId: string,
  overrides: Partial<RepayDebtBody> = {},
): RepayDebtBody {
  return {
    accountId,
    categoryId: null,
    activityId: null,
    amount: 400,
    interest: 0,
    date: '2026-02-15',
    ...overrides,
  };
}

async function createDebt(app: TestApp, headers: Headers, path: string, payload: object) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/debts/${path}`,
    headers,
    payload,
  });
  if (res.statusCode !== 201) {
    throw new Error(`createDebt failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllDebtsResponse[number];
}

export const createLoan = (
  app: TestApp,
  headers: Headers,
  accountId: string | null,
  overrides: Partial<CreateLoanBody> = {},
) => createDebt(app, headers, 'loans', buildLoanPayload(accountId, overrides));

export const createPaidForMe = (
  app: TestApp,
  headers: Headers,
  overrides: Partial<CreatePaidForMeBody> = {},
) => createDebt(app, headers, 'paid-for-me', buildPaidForMePayload(overrides));

export function buildProjectPayload(overrides: Partial<CreateProjectBody> = {}): CreateProjectBody {
  return { name: 'Laptop', kind: 'target', amount: 1000, targetDate: null, ...overrides };
}

export async function createProject(
  app: TestApp,
  headers: Headers,
  overrides: Partial<CreateProjectBody> = {},
) {
  const res = await call(app, {
    method: 'POST',
    url: `${API}/projects`,
    headers,
    payload: buildProjectPayload(overrides),
  });
  if (res.statusCode !== 201) {
    throw new Error(`createProject failed: ${res.statusCode} ${res.body}`);
  }
  return res.json() as AllProjectsResponse[number];
}
