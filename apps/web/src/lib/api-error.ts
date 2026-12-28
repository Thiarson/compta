import { toast } from 'sonner';

import { m } from '@/paraglide/messages';

import type { ErrorCode } from '@compta/contracts';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);

    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ValidationDetail {
  instancePath: string;
  // `errors` holds the failed rules behind a custom message (ajv-errors)
  params: { missingProperty?: unknown; errors?: { keyword: string }[] };
  message?: string;
}

const codeMessages: Record<ErrorCode, () => string> & Record<string, (() => string) | undefined> = {
  EMAIL_IN_USE: m.error_email_in_use,
  EMAIL_ALREADY_VERIFIED: m.error_email_already_verified,
  INVALID_CREDENTIALS: m.error_invalid_credentials,
  INVALID_VERIFICATION_TOKEN: m.error_invalid_verification_token,
  INVALID_PASSWORD_RESET_TOKEN: m.error_invalid_reset_token,
  LAST_ACCOUNT: m.error_last_account,
  ACCOUNT_NOT_FOUND: m.error_account_not_found,
  SAME_ACCOUNT: m.error_same_account,
  CATEGORY_NOT_FOUND: m.error_category_not_found,
  ACTIVITY_NOT_FOUND: m.error_activity_not_found,
  TRANSACTION_NOT_FOUND: m.error_transaction_not_found,
  SCHEDULED_PAYMENT_NOT_FOUND: m.error_scheduled_payment_not_found,
  SCHEDULED_PAYMENT_CHANGED: m.error_scheduled_payment_changed,
  DEBT_NOT_FOUND: m.error_debt_not_found,
  DEBT_OVERPAID: m.error_debt_overpaid,
  DEBT_AMOUNT_TOO_LOW: m.error_debt_amount_too_low,
  INTEREST_TOO_HIGH: m.error_interest_too_high,
  PROJECT_NOT_FOUND: m.error_project_not_found,
  PROJECT_OVERDRAWN: m.error_project_overdrawn,
  NOT_ENOUGH_FREE_MONEY: m.error_not_enough_free_money,
  UNAUTHORIZED: m.error_session_expired,
  TOO_MANY_REQUESTS: m.error_too_many_requests,
  INTERNAL_SERVER_ERROR: m.error_generic,
  UNKNOWN_ERROR: m.error_generic,
};

// Rules a form can break, by field and JSON Schema keyword (see packages/contracts).
const fieldMessages: Record<string, (() => string) | undefined> = {
  'email.format': m.invalid_email,
  'username.minLength': m.invalid_username_short,
  'password.minLength': m.invalid_password_short,
  'newPassword.minLength': m.invalid_password_short,
  'name.minLength': m.invalid_name_short,
  'name.pattern': m.invalid_name_blank,
  'amount.type': m.invalid_amount_integer,
  'amount.exclusiveMinimum': m.invalid_amount_positive,
  'amount.maximum': m.invalid_amount_large,
  'dueDate.format': m.invalid_due_date,
  'dueDate.pattern': m.invalid_due_date,
  'description.minLength': m.invalid_description_short,
};

function fieldFromDetail(detail: ValidationDetail): string | null {
  if (detail.instancePath) {
    return detail.instancePath.replace(/^\//, '');
  }
  const missingProperty = detail.params.missingProperty;
  return typeof missingProperty === 'string' ? missingProperty : null;
}

function detailMessage(detail: ValidationDetail) {
  const rule = `${fieldFromDetail(detail)}.${detail.params.errors?.[0]?.keyword}`;
  return fieldMessages[rule]?.() ?? detail.message;
}

// The error in the user's language. An API error without a translation keeps its English message,
// which says more than a generic one; `fallback` is for anything else, such as a network failure.
export function errorMessage(error: unknown, fallback = m.error_generic()) {
  if (!(error instanceof ApiError)) return fallback;

  if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
    const messages = (error.details as ValidationDetail[]).map(detailMessage).filter(Boolean);
    if (messages.length > 0) return messages.join(' · ');
  }
  return codeMessages[error.code]?.() ?? error.message;
}

// Per-field messages live in ApiError.details, not .message (always "Validation failed").
export function getFieldErrors(error: unknown, field: string): { message?: string }[] {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') {
    return [];
  }

  const details = error.details as ValidationDetail[] | undefined;

  return (details ?? [])
    .filter((detail) => fieldFromDetail(detail) === field)
    .map((detail) => ({ message: detailMessage(detail) }));
}

export function toastApiError(error: unknown) {
  toast.error(errorMessage(error));
}

// For forms that render validation errors inline: toast everything else.
export function toastFormError(error: unknown) {
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') return;
  toastApiError(error);
}
