export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL_ERROR",
  "EMAIL_ALREADY_USED",
  "INVALID_CREDENTIALS",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
