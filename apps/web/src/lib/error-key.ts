import { ApiError } from "./api-client";

/** Translation key of a failed request. Network failures have no code of their own. */
export const errorKey = (error: unknown) =>
  `errors.${error instanceof ApiError ? error.code : "UNKNOWN_ERROR"}` as const;
