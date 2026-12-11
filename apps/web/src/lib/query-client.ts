import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api-client";
import { endSession, refreshSession } from "./session";

export const createQueryClient = () => {
  // A session can expire while the app is open; any request may be the first to find out.
  const onError = (error: unknown) => {
    if (!(error instanceof ApiError)) return;
    if (error.code === "UNAUTHORIZED") endSession(client);
    // The CSRF token is fetched again, so the next attempt works.
    if (error.code === "FORBIDDEN") void refreshSession(client);
  };

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          const isClientError = error instanceof ApiError && error.status < 500;
          return !isClientError && failureCount < 2;
        },
      },
    },
  });

  return client;
};

export const queryClient = createQueryClient();
