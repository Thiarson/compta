// Errors a client can tell apart and translate. Other errors only carry a generic code (NOT_FOUND, ...).
export type ErrorCode =
  | 'EMAIL_IN_USE'
  | 'EMAIL_ALREADY_VERIFIED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_VERIFICATION_TOKEN'
  | 'INVALID_PASSWORD_RESET_TOKEN'
  | 'LAST_ACCOUNT'
  | 'ACCOUNT_NOT_FOUND'
  | 'CATEGORY_NOT_FOUND'
  | 'ACTIVITY_NOT_FOUND'
  | 'TRANSACTION_NOT_FOUND';
