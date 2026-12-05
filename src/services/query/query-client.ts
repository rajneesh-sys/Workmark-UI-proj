import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../api/ApiError";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) =>
        !(
          error instanceof ApiError &&
          (error.status !== null || error.kind === "configuration")
        ) && failureCount < 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: false,
    },
  },
});
