import type { Locale } from "@clearpocket/shared";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch, clearCsrfToken } from "./api-client";
import type { User } from "./auth-api";

const sessionKey = ["session"] as const;

/** `null` means nobody is logged in; an error means the API could not tell. */
const fetchSession = async () => {
  try {
    return await apiFetch<User>("/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
};

export const useSession = () =>
  useQuery({ queryKey: sessionKey, queryFn: fetchSession, staleTime: Infinity, retry: false });

// Everything else in the cache belongs to whoever was logged in before.
const dropUserData = (client: QueryClient) =>
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== sessionKey[0] });

export const startSession = (client: QueryClient, user: User) => {
  dropUserData(client);
  client.setQueryData(sessionKey, user);
};

export const endSession = (client: QueryClient) => {
  clearCsrfToken();
  dropUserData(client);
  client.setQueryData(sessionKey, null);
};

/** Another tab may have replaced the session, leaving this one with a stale CSRF token and user. */
export const refreshSession = async (client: QueryClient) => {
  const before = client.getQueryData<User | null>(sessionKey);
  await client.refetchQueries({ queryKey: sessionKey });
  const after = client.getQueryData<User | null>(sessionKey);
  if (before?.id !== after?.id) dropUserData(client);
};

export const isLoggedIn = (client: QueryClient) => Boolean(client.getQueryData(sessionKey));

export const setSessionLocale = (client: QueryClient, locale: Locale) =>
  client.setQueryData<User | null>(sessionKey, (user) => user && { ...user, locale });
